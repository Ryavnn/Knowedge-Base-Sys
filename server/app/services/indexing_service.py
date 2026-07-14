"""
services/indexing_service.py
-----------------------------
Module 13: Admin monitoring and indexing statistics service.

Provides system-wide visibility into the embedding pipeline health:
  • get_indexing_stats()         – aggregate counts by embedding_status
  • get_article_index_status()   – per-article embedding completeness
  • get_stale_articles()         – articles with un-embedded chunks
  • reset_failed_to_pending()    – admin recovery: reschedule failed chunks

These methods are read-heavy and cheap to call; they do NOT modify embeddings.
"""
from __future__ import annotations

import uuid
import logging
from typing import Optional

from sqlalchemy import func

from app.extensions import db
from app.models.article_chunk import ArticleChunk, EmbeddingStatus
from app.models.article import Article, ArticleStatus

logger = logging.getLogger(__name__)


class IndexingService:
    """
    Read-only (mostly) service for monitoring the embedding pipeline.
    Used by admin routes and diagnostic dashboards.
    """

    # ------------------------------------------------------------------ #
    #  get_indexing_stats()
    # ------------------------------------------------------------------ #

    @staticmethod
    def get_indexing_stats() -> dict:
        """
        Return aggregate embedding status counts across all chunks.

        Returns:
            {
                "total_chunks":      int,
                "embedded_chunks":   int,   # status = completed
                "pending_chunks":    int,   # status = pending
                "processing_chunks": int,   # status = processing (in-flight)
                "failed_chunks":     int,   # status = failed
                "coverage_pct":      float, # embedded / total * 100
            }
        """
        rows = (
            db.session.query(
                ArticleChunk.embedding_status,
                func.count(ArticleChunk.id).label("cnt"),
            )
            .group_by(ArticleChunk.embedding_status)
            .all()
        )

        counts = {
            EmbeddingStatus.PENDING:    0,
            EmbeddingStatus.PROCESSING: 0,
            EmbeddingStatus.COMPLETED:  0,
            EmbeddingStatus.FAILED:     0,
        }
        for status, cnt in rows:
            # status may come back as str or enum depending on dialect
            try:
                key = EmbeddingStatus(status) if isinstance(status, str) else status
                counts[key] = cnt
            except ValueError:
                pass  # unknown value – skip

        total     = sum(counts.values())
        completed = counts[EmbeddingStatus.COMPLETED]
        coverage  = round((completed / total * 100), 2) if total else 0.0

        return {
            "total_chunks":      total,
            "embedded_chunks":   completed,
            "pending_chunks":    counts[EmbeddingStatus.PENDING],
            "processing_chunks": counts[EmbeddingStatus.PROCESSING],
            "failed_chunks":     counts[EmbeddingStatus.FAILED],
            "coverage_pct":      coverage,
        }

    # ------------------------------------------------------------------ #
    #  get_article_index_status()
    # ------------------------------------------------------------------ #

    @staticmethod
    def get_article_index_status(article_id: str) -> dict:
        """
        Return per-chunk embedding status breakdown for a single article.

        Args:
            article_id: UUID string of the article.

        Returns:
            {
                "article_id":    str,
                "total_chunks":  int,
                "completed":     int,
                "pending":       int,
                "processing":    int,
                "failed":        int,
                "fully_indexed": bool,
                "embedding_model": str | None,
            }

        Raises:
            LookupError: Article not found.
        """
        try:
            uid = uuid.UUID(str(article_id))
        except (ValueError, AttributeError) as exc:
            raise ValueError(f"Invalid article_id: {article_id}") from exc

        article = Article.query.filter_by(id=uid).first()
        if not article:
            raise LookupError(f"Article {article_id} not found.")

        rows = (
            db.session.query(
                ArticleChunk.embedding_status,
                func.count(ArticleChunk.id).label("cnt"),
            )
            .filter(ArticleChunk.article_id == uid)
            .group_by(ArticleChunk.embedding_status)
            .all()
        )

        counts = {s: 0 for s in EmbeddingStatus}
        for status, cnt in rows:
            try:
                key = EmbeddingStatus(status) if isinstance(status, str) else status
                counts[key] = cnt
            except ValueError:
                pass

        total      = sum(counts.values())
        completed  = counts[EmbeddingStatus.COMPLETED]

        # Get the model used (from the most recently embedded chunk)
        latest = (
            ArticleChunk.query
            .filter(
                ArticleChunk.article_id == uid,
                ArticleChunk.embedding_status == EmbeddingStatus.COMPLETED,
            )
            .order_by(ArticleChunk.embedded_at.desc())
            .first()
        )
        model = latest.embedding_model if latest else None

        return {
            "article_id":     str(uid),
            "total_chunks":   total,
            "completed":      completed,
            "pending":        counts[EmbeddingStatus.PENDING],
            "processing":     counts[EmbeddingStatus.PROCESSING],
            "failed":         counts[EmbeddingStatus.FAILED],
            "fully_indexed":  (total > 0 and completed == total),
            "embedding_model": model,
        }

    # ------------------------------------------------------------------ #
    #  get_stale_articles()
    # ------------------------------------------------------------------ #

    @staticmethod
    def get_stale_articles() -> list[dict]:
        """
        Return published articles that have at least one un-embedded chunk
        (status = pending | processing | failed).

        Returns:
            List of {article_id, slug, stale_chunk_count} dicts.
        """
        rows = (
            db.session.query(
                Article.id,
                Article.slug,
                func.count(ArticleChunk.id).label("stale_count"),
            )
            .join(ArticleChunk, ArticleChunk.article_id == Article.id)
            .filter(
                Article.status == ArticleStatus.PUBLISHED,
                ArticleChunk.embedding_status != EmbeddingStatus.COMPLETED,
            )
            .group_by(Article.id, Article.slug)
            .order_by(func.count(ArticleChunk.id).desc())
            .all()
        )

        return [
            {
                "article_id":        str(row.id),
                "slug":              row.slug,
                "stale_chunk_count": row.stale_count,
            }
            for row in rows
        ]

    # ------------------------------------------------------------------ #
    #  reset_failed_to_pending()
    # ------------------------------------------------------------------ #

    @staticmethod
    def reset_failed_to_pending(article_id: Optional[str] = None) -> int:
        """
        Reset failed chunks back to 'pending' so the retry job picks them up.

        Args:
            article_id: If provided, only reset chunks for that article.
                        If None, reset all failed chunks globally.

        Returns:
            Number of chunks reset.
        """
        query = ArticleChunk.query.filter_by(
            embedding_status=EmbeddingStatus.FAILED
        )

        if article_id:
            try:
                uid = uuid.UUID(str(article_id))
                query = query.filter_by(article_id=uid)
            except (ValueError, AttributeError):
                return 0

        chunks = query.all()
        count  = len(chunks)

        for chunk in chunks:
            chunk.embedding_status = EmbeddingStatus.PENDING

        db.session.commit()
        logger.info(
            "[IndexingService] reset_failed_to_pending: reset %d chunks  article_id=%s",
            count, article_id or "ALL",
        )
        return count
