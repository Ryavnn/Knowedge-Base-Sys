"""
services/embedding_service.py
------------------------------
Module 13: Embedding lifecycle management for the RAG pipeline.

Responsibilities:
  • generate_article_embeddings() – batch-embed all chunks of an article
  • generate_chunk_embedding()    – embed a single chunk (partial reindex)
  • reindex_article()             – full delete-regenerate-embed cycle
  • reindex_all_published()       – system-wide migration / reindex
  • get_failed_chunks()           – query helper for the retry background job

Design decisions:
  - GeminiClient is instantiated lazily from Flask app config so the service
    can be imported at module level without needing an app context.
  - Every DB mutation is guarded by try/except; failures mark the chunk as
    'failed' rather than crashing the entire article pipeline.
  - embedding_status transitions:  pending → processing → completed | failed
  - Calls ChunkService.regenerate_article_chunks() internally during reindex
    so callers only need to invoke EmbeddingService.reindex_article().
  - Does NOT commit — callers (ArticleService / publish route) commit so the
    embedding write and the status change are atomic with any surrounding work.
    Exception: generate_article_embeddings() and reindex_article() commit
    internally because they are called after a prior commit by ArticleService.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Optional

from flask import current_app

from app.extensions import db
from app.models.article_chunk import ArticleChunk, EmbeddingStatus
from app.models.article import Article, ArticleStatus

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Module-level helpers
# ---------------------------------------------------------------------------

def _get_gemini_client():
    """
    Build a GeminiClient from the current Flask app config.

    Returns a new instance on every call (cheap – no long-lived connection).
    """
    from app.services.gemini_client import GeminiClient, GeminiApiError

    api_key   = current_app.config.get("GEMINI_API_KEY")
    model     = current_app.config.get("GEMINI_EMBEDDING_MODEL", "models/text-embedding-004")
    dimension = int(current_app.config.get("EMBEDDING_DIMENSION", 768))
    batch     = int(current_app.config.get("GEMINI_EMBEDDING_BATCH_SIZE", 50))
    retries   = int(current_app.config.get("GEMINI_EMBEDDING_MAX_RETRIES", 3))
    timeout   = int(current_app.config.get("GEMINI_EMBEDDING_TIMEOUT", 30))

    if not api_key:
        raise GeminiApiError(
            "GEMINI_API_KEY is not set. Embedding pipeline is unavailable."
        )

    return GeminiClient(
        api_key=api_key,
        embedding_model=model,
        embedding_dimension=dimension,
        batch_size=batch,
        max_retries=retries,
        timeout=timeout,
    )


# ---------------------------------------------------------------------------
# EmbeddingService
# ---------------------------------------------------------------------------

class EmbeddingService:
    """
    Manages the full vector-indexing lifecycle for article chunks.

    All methods are static, mirroring the project's service-layer pattern.
    """

    # ------------------------------------------------------------------ #
    #  generate_article_embeddings()
    # ------------------------------------------------------------------ #

    @staticmethod
    def generate_article_embeddings(article_id: str) -> dict:
        """
        Generate and persist embeddings for every chunk of *article_id*.

        Flow:
          1. Load all chunks (ordered by chunk_index)
          2. Mark all as 'processing'
          3. Collect chunk_texts → send to Gemini in batch(es)
          4. Validate each vector dimension
          5. Store vectors + mark chunks 'completed'
          6. Mark any failed chunks as 'failed'
          7. Commit and return a summary dict

        Args:
            article_id: UUID string of the target article.

        Returns:
            {
                "article_id":   str,
                "total":        int,
                "completed":    int,
                "failed":       int,
                "model":        str,
            }

        Raises:
            ValueError:     article_id is not a valid UUID.
            RuntimeError:   Article has no chunks to embed.
            GeminiApiError: Unrecoverable API error (all chunks marked failed).
        """
        from app.services.gemini_client import GeminiApiError, EmbeddingDimensionError

        try:
            uid = uuid.UUID(str(article_id))
        except (ValueError, AttributeError) as exc:
            raise ValueError(f"Invalid article_id: {article_id}") from exc

        t_start = datetime.now(timezone.utc)
        logger.info(
            "[EmbeddingService] generate_article_embeddings START  article_id=%s", uid
        )

        # 1. Load chunks
        chunks: list[ArticleChunk] = (
            ArticleChunk.query
            .filter_by(article_id=uid)
            .order_by(ArticleChunk.chunk_index.asc())
            .all()
        )

        if not chunks:
            logger.warning(
                "[EmbeddingService] No chunks found for article_id=%s – nothing to embed.", uid
            )
            return {
                "article_id": str(uid),
                "total": 0,
                "completed": 0,
                "failed": 0,
                "model": "",
            }

        # 2. Mark all as 'processing'
        for chunk in chunks:
            chunk.embedding_status = EmbeddingStatus.PROCESSING
        db.session.flush()

        client = _get_gemini_client()
        model_name = client.embedding_model
        completed = 0
        failed = 0
        texts = [c.chunk_text for c in chunks]

        # 3-5. Batch embed + store vectors
        try:
            vectors = client.embed_chunks(texts)

            if len(vectors) != len(chunks):
                raise GeminiApiError(
                    f"Vector count mismatch: got {len(vectors)}, expected {len(chunks)}."
                )

            now = datetime.now(timezone.utc)
            for chunk, vector in zip(chunks, vectors):
                try:
                    if len(vector) != client.embedding_dimension:
                        raise EmbeddingDimensionError(
                            f"Dimension mismatch on chunk {chunk.id}: "
                            f"got {len(vector)}, expected {client.embedding_dimension}."
                        )
                    chunk.embedding         = vector
                    chunk.embedding_status  = EmbeddingStatus.COMPLETED
                    chunk.embedded_at       = now
                    chunk.embedding_model   = model_name
                    completed += 1

                except EmbeddingDimensionError as exc:
                    logger.error(
                        "[EmbeddingService] dimension error chunk_id=%s: %s",
                        chunk.id, exc,
                    )
                    chunk.embedding_status = EmbeddingStatus.FAILED
                    failed += 1

        except GeminiApiError as exc:
            # Entire batch failed – mark all remaining processing chunks as failed
            logger.error(
                "[EmbeddingService] Gemini batch failed article_id=%s: %s", uid, exc
            )
            for chunk in chunks:
                if chunk.embedding_status == EmbeddingStatus.PROCESSING:
                    chunk.embedding_status = EmbeddingStatus.FAILED
                    failed += 1

        db.session.commit()

        duration_ms = int(
            (datetime.now(timezone.utc) - t_start).total_seconds() * 1000
        )
        logger.info(
            "[EmbeddingService] generate_article_embeddings DONE  "
            "article_id=%s  total=%d  completed=%d  failed=%d  model=%s  duration_ms=%d",
            uid, len(chunks), completed, failed, model_name, duration_ms,
        )

        return {
            "article_id": str(uid),
            "total":      len(chunks),
            "completed":  completed,
            "failed":     failed,
            "model":      model_name,
        }

    # ------------------------------------------------------------------ #
    #  generate_chunk_embedding()
    # ------------------------------------------------------------------ #

    @staticmethod
    def generate_chunk_embedding(chunk_id: str) -> dict:
        """
        Embed a single chunk by its UUID.

        Used for partial reindexing without touching the rest of the article.

        Args:
            chunk_id: UUID string of the target ArticleChunk.

        Returns:
            {"chunk_id": str, "status": "completed"|"failed", "model": str}

        Raises:
            ValueError:    chunk_id is not a valid UUID.
            LookupError:   Chunk not found.
        """
        from app.services.gemini_client import GeminiApiError, EmbeddingDimensionError

        try:
            uid = uuid.UUID(str(chunk_id))
        except (ValueError, AttributeError) as exc:
            raise ValueError(f"Invalid chunk_id: {chunk_id}") from exc

        chunk: Optional[ArticleChunk] = ArticleChunk.query.filter_by(id=uid).first()
        if not chunk:
            raise LookupError(f"ArticleChunk {chunk_id} not found.")

        logger.info(
            "[EmbeddingService] generate_chunk_embedding  chunk_id=%s  article_id=%s",
            uid, chunk.article_id,
        )

        chunk.embedding_status = EmbeddingStatus.PROCESSING
        db.session.flush()

        client = _get_gemini_client()

        try:
            vectors = client.embed_chunks([chunk.chunk_text])
            vector  = vectors[0]

            if len(vector) != client.embedding_dimension:
                raise EmbeddingDimensionError(
                    f"Chunk {uid}: got {len(vector)} dims, expected {client.embedding_dimension}."
                )

            chunk.embedding        = vector
            chunk.embedding_status = EmbeddingStatus.COMPLETED
            chunk.embedded_at      = datetime.now(timezone.utc)
            chunk.embedding_model  = client.embedding_model
            db.session.commit()

            logger.info(
                "[EmbeddingService] generate_chunk_embedding COMPLETED  chunk_id=%s  model=%s",
                uid, client.embedding_model,
            )
            return {
                "chunk_id": str(uid),
                "status":   "completed",
                "model":    client.embedding_model,
            }

        except (GeminiApiError, EmbeddingDimensionError) as exc:
            logger.error(
                "[EmbeddingService] generate_chunk_embedding FAILED  chunk_id=%s: %s",
                uid, exc,
            )
            chunk.embedding_status = EmbeddingStatus.FAILED
            db.session.commit()
            return {
                "chunk_id": str(uid),
                "status":   "failed",
                "model":    client.embedding_model if client else "",
            }

    # ------------------------------------------------------------------ #
    #  reindex_article()
    # ------------------------------------------------------------------ #

    @staticmethod
    def reindex_article(article_id: str) -> dict:
        """
        Full reindex of an article:
          1. Delete all existing chunks (resets embeddings)
          2. Regenerate chunks from article content (ChunkService)
          3. Generate new embeddings and store vectors

        Used after major content updates or model migrations.

        Args:
            article_id: UUID string of the target article.

        Returns:
            Embedding summary dict from generate_article_embeddings().

        Raises:
            ValueError:   Invalid article_id.
            LookupError:  Article not found.
        """
        from app.services.chunk_service import ChunkService

        try:
            uid = uuid.UUID(str(article_id))
        except (ValueError, AttributeError) as exc:
            raise ValueError(f"Invalid article_id: {article_id}") from exc

        article: Optional[Article] = Article.query.filter_by(id=uid).first()
        if not article:
            raise LookupError(f"Article {article_id} not found.")

        logger.info(
            "[EmbeddingService] reindex_article START  article_id=%s  slug=%s",
            uid, article.slug,
        )

        # Step 1+2: delete + regenerate chunks (ChunkService handles delete internally)
        ChunkService.regenerate_article_chunks(article)
        db.session.commit()

        # Step 3: generate embeddings
        result = EmbeddingService.generate_article_embeddings(str(uid))

        logger.info(
            "[EmbeddingService] reindex_article DONE  article_id=%s  "
            "completed=%d  failed=%d",
            uid, result["completed"], result["failed"],
        )
        return result

    # ------------------------------------------------------------------ #
    #  reindex_all_published()
    # ------------------------------------------------------------------ #

    @staticmethod
    def reindex_all_published(
        batch_size: int = 10,
        dry_run: bool = False,
    ) -> dict:
        """
        Reindex all published articles. Intended for system-wide model migrations.

        Args:
            batch_size: Articles processed per iteration (memory control).
            dry_run:    If True, logs what would be reindexed without doing it.

        Returns:
            {
                "total_articles": int,
                "processed":      int,
                "total_chunks":   int,
                "completed":      int,
                "failed":         int,
            }
        """
        articles = (
            Article.query
            .filter_by(status=ArticleStatus.PUBLISHED)
            .order_by(Article.created_at.asc())
            .all()
        )

        total_articles = len(articles)
        processed = completed = failed = total_chunks = 0

        logger.info(
            "[EmbeddingService] reindex_all_published: %d published articles  dry_run=%s",
            total_articles, dry_run,
        )

        for i in range(0, total_articles, batch_size):
            batch = articles[i : i + batch_size]
            for article in batch:
                if dry_run:
                    logger.info(
                        "[EmbeddingService] DRY RUN: would reindex article_id=%s slug=%s",
                        article.id, article.slug,
                    )
                    processed += 1
                    continue

                try:
                    result = EmbeddingService.reindex_article(str(article.id))
                    total_chunks += result["total"]
                    completed    += result["completed"]
                    failed       += result["failed"]
                    processed    += 1
                except Exception as exc:
                    logger.error(
                        "[EmbeddingService] reindex_all_published: "
                        "error on article_id=%s: %s",
                        article.id, exc,
                    )
                    failed += 1

        logger.info(
            "[EmbeddingService] reindex_all_published DONE: "
            "articles=%d  processed=%d  chunks=%d  completed=%d  failed=%d",
            total_articles, processed, total_chunks, completed, failed,
        )
        return {
            "total_articles": total_articles,
            "processed":      processed,
            "total_chunks":   total_chunks,
            "completed":      completed,
            "failed":         failed,
        }

    # ------------------------------------------------------------------ #
    #  get_failed_chunks()
    # ------------------------------------------------------------------ #

    @staticmethod
    def get_failed_chunks(limit: int = 200) -> list[ArticleChunk]:
        """
        Return chunks with embedding_status='failed', ordered oldest-first.

        Used by the hourly retry background job.

        Args:
            limit: Maximum number of chunks to return.

        Returns:
            List of ArticleChunk ORM instances.
        """
        return (
            ArticleChunk.query
            .filter_by(embedding_status=EmbeddingStatus.FAILED)
            .order_by(ArticleChunk.updated_at.asc())
            .limit(limit)
            .all()
        )

    # ------------------------------------------------------------------ #
    #  get_pending_chunks()
    # ------------------------------------------------------------------ #

    @staticmethod
    def get_pending_chunks(limit: int = 200) -> list[ArticleChunk]:
        """
        Return chunks with embedding_status='pending', ordered oldest-first.

        Used to bootstrap the embedding queue after server restart.

        Args:
            limit: Maximum number of chunks to return.

        Returns:
            List of ArticleChunk ORM instances.
        """
        return (
            ArticleChunk.query
            .filter_by(embedding_status=EmbeddingStatus.PENDING)
            .order_by(ArticleChunk.created_at.asc())
            .limit(limit)
            .all()
        )
