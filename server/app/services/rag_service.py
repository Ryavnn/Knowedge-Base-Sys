"""
services/rag_service.py
------------------------
RAG (Retrieval-Augmented Generation) pipeline coordinator.

Handles:
  - Article ingestion: chunking + embedding via OpenRouter
  - Query pipeline: embed query → pgvector similarity search → context assembly
"""
from __future__ import annotations

import logging
from typing import Optional

from flask import current_app
from sqlalchemy import text

from app.extensions import db
from app.models.article_chunk import ArticleChunk, EmbeddingStatus

logger = logging.getLogger(__name__)


def _get_embedding_client():
    """Build an OpenRouterClient from the current Flask app config."""
    from app.services.openrouter_client import OpenRouterClient
    from app.services.gemini_client import GeminiApiError

    api_key   = current_app.config.get("OPENROUTER_API_KEY")
    model     = current_app.config.get("OPENROUTER_EMBEDDING_MODEL", "nvidia/nemotron-3-embed-1b:free")
    dimension = int(current_app.config.get("EMBEDDING_DIMENSION", 2048))
    batch     = int(current_app.config.get("EMBEDDING_BATCH_SIZE", 50))
    retries   = int(current_app.config.get("EMBEDDING_MAX_RETRIES", 3))
    timeout   = int(current_app.config.get("EMBEDDING_TIMEOUT", 30))

    if not api_key:
        raise GeminiApiError(
            "OPENROUTER_API_KEY is not set. RAG pipeline is unavailable."
        )

    return OpenRouterClient(
        api_key=api_key,
        embedding_model=model,
        embedding_dimension=dimension,
        batch_size=batch,
        max_retries=retries,
        timeout=timeout,
    )


class RAGService:
    """
    Service responsible for coordinating the RAG Ingestion & Query Pipelines.
    Handles HTML/Markdown parsing, section-based chunking, pgvector similarity search,
    and context assembly.
    """
    def __init__(
        self,
        similarity_threshold: Optional[float] = None,
        top_k: Optional[int] = None,
    ):
        """
        Initializes the RAG service.

        Args:
            similarity_threshold (float): Minimum score required to retrieve content.
            top_k (int): Maximum number of chunks to fetch.
        """
        self.similarity_threshold = similarity_threshold
        self.top_k = top_k

    def _resolve_config(self):
        """Resolve threshold and top_k from Flask config if not set."""
        if self.similarity_threshold is None:
            self.similarity_threshold = current_app.config.get("RAG_SIMILARITY_THRESHOLD", 0.72)
        if self.top_k is None:
            self.top_k = current_app.config.get("RAG_TOP_K", 8)

    def ingest_article(self, article_id: str, content: str) -> bool:
        """
        Executes ingestion pipeline: delegates to ChunkService + EmbeddingService.

        Args:
            article_id (str): UUID of the article being published or updated.
            content (str): New content of the article.

        Returns:
            bool: True if successful, False otherwise.
        """
        from app.services.embedding_service import EmbeddingService

        try:
            result = EmbeddingService.generate_article_embeddings(article_id)
            return result["completed"] > 0
        except Exception as exc:
            logger.error("[RAGService] ingest_article FAILED: %s", exc)
            return False

    def retrieve_context(self, query_text: str, type_filter: str = None) -> list[dict]:
        """
        Executes query pipeline: embeds query, runs pgvector similarity search,
        discards chunks below threshold, and returns context candidate chunks.

        Args:
            query_text (str): Raw user search query.
            type_filter (str): Optional article type category restriction.

        Returns:
            list[dict]: List of retrieved chunks with similarity scores.
        """
        self._resolve_config()

        # 1. Embed the query
        client = _get_embedding_client()
        query_vec = client.embed_query(query_text)

        # 2. Run pgvector cosine similarity search
        sql = text("""
            SELECT
                ac.id,
                ac.article_id,
                ac.chunk_index,
                ac.chunk_type,
                ac.chunk_text,
                ac.heading_path,
                1 - (ac.embedding <=> CAST(:qvec AS vector)) AS similarity
            FROM article_chunks ac
            WHERE ac.embedding IS NOT NULL
              AND ac.embedding_status = 'completed'
            ORDER BY ac.embedding <=> CAST(:qvec AS vector)
            LIMIT :topk
        """)

        rows = db.session.execute(
            sql,
            {"qvec": str(query_vec), "topk": self.top_k},
        ).fetchall()

        # 3. Filter by threshold and build results
        results = []
        for row in rows:
            sim = float(row.similarity)
            if sim < self.similarity_threshold:
                continue
            results.append(
                {
                    "chunk_id":     str(row.id),
                    "article_id":   str(row.article_id),
                    "chunk_index":  row.chunk_index,
                    "chunk_type":   row.chunk_type,
                    "content":      row.chunk_text,
                    "heading_path": row.heading_path,
                    "similarity":   round(sim, 6),
                }
            )

        logger.info(
            "[RAGService] retrieve_context: query=%r  top_k=%d  threshold=%.2f  results=%d",
            query_text[:80], self.top_k, self.similarity_threshold, len(results),
        )
        return results

    def assemble_context(self, chunks: list[dict], max_tokens: int = 4000) -> str:
        """
        Groups chunks by parent article, deduplicates overlap, and compiles
        the prompt context block within token limits.

        Args:
            chunks (list[dict]): Retrieved chunks from retrieve_context().
            max_tokens (int): Token ceiling.

        Returns:
            str: Compiled context block with source labels.
        """
        if not chunks:
            return ""

        context_parts = []
        current_tokens = 0

        for chunk in chunks:
            # Approximate token count (1 token ≈ 4 chars)
            chunk_tokens = len(chunk.get("content", "")) // 4
            if current_tokens + chunk_tokens > max_tokens:
                break

            heading = chunk.get("heading_path", "")
            source_label = f"[Article {chunk['article_id'][:8]}… | {heading}]" if heading else f"[Article {chunk['article_id'][:8]}…]"
            context_parts.append(f"{source_label}\n{chunk['content']}")
            current_tokens += chunk_tokens

        return "\n\n---\n\n".join(context_parts)
