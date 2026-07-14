"""
jobs/retry_failed_embeddings.py
---------------------------------
Module 13: Background job that automatically retries failed chunk embeddings.

Schedule: every hour (configured in app/__init__.py via APScheduler).

Flow:
    1. Query all chunks with embedding_status = 'failed'
    2. For each failed chunk: call EmbeddingService.generate_chunk_embedding()
    3. Log success / persistent failure
    4. Update stats

The job is idempotent and safe to run multiple times. Chunks that succeed
are moved to 'completed'; those that fail again remain 'failed' for the
next retry cycle.

The scheduler is registered in the app factory (app/__init__.py).  This file
only defines the job function – it does NOT start the scheduler itself.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


def retry_failed_embeddings(app) -> dict:
    """
    Retry all chunks currently marked as embedding_status = 'failed'.

    This function is designed to be called by APScheduler with an app
    reference so it can push its own application context.

    Args:
        app: The Flask application instance.

    Returns:
        {
            "run_at":      ISO timestamp,
            "total_found": int,
            "retried":     int,
            "recovered":   int,   # newly completed
            "still_failed": int,  # failed again
        }
    """
    run_at = datetime.now(timezone.utc).isoformat()
    logger.info("[RetryJob] retry_failed_embeddings: START  run_at=%s", run_at)

    with app.app_context():
        from app.services.embedding_service import EmbeddingService

        failed_chunks = EmbeddingService.get_failed_chunks(limit=500)
        total_found   = len(failed_chunks)

        if total_found == 0:
            logger.info("[RetryJob] No failed chunks found. Nothing to retry.")
            return {
                "run_at":       run_at,
                "total_found":  0,
                "retried":      0,
                "recovered":    0,
                "still_failed": 0,
            }

        logger.info("[RetryJob] Found %d failed chunk(s) to retry.", total_found)

        retried = recovered = still_failed = 0

        for chunk in failed_chunks:
            chunk_id = str(chunk.id)
            try:
                result = EmbeddingService.generate_chunk_embedding(chunk_id)
                retried += 1
                if result.get("status") == "completed":
                    recovered += 1
                    logger.info(
                        "[RetryJob] chunk_id=%s  RECOVERED  model=%s",
                        chunk_id, result.get("model"),
                    )
                else:
                    still_failed += 1
                    logger.warning(
                        "[RetryJob] chunk_id=%s  STILL FAILED", chunk_id
                    )
            except Exception as exc:
                still_failed += 1
                logger.error(
                    "[RetryJob] chunk_id=%s  EXCEPTION: %s", chunk_id, exc
                )

        summary = {
            "run_at":       run_at,
            "total_found":  total_found,
            "retried":      retried,
            "recovered":    recovered,
            "still_failed": still_failed,
        }
        logger.info(
            "[RetryJob] retry_failed_embeddings: DONE  "
            "found=%d  retried=%d  recovered=%d  still_failed=%d",
            total_found, retried, recovered, still_failed,
        )
        return summary


def retry_pending_embeddings(app) -> dict:
    """
    Embed chunks that were created but never had an embedding attempt.

    Runs after server restart to catch any chunks left in 'pending' status
    (e.g., after a crash before the embedding pipeline ran).

    Args:
        app: The Flask application instance.

    Returns:
        Summary dict (same schema as retry_failed_embeddings).
    """
    run_at = datetime.now(timezone.utc).isoformat()
    logger.info("[RetryJob] retry_pending_embeddings: START  run_at=%s", run_at)

    with app.app_context():
        from app.services.embedding_service import EmbeddingService

        pending_chunks = EmbeddingService.get_pending_chunks(limit=500)
        total_found    = len(pending_chunks)

        if total_found == 0:
            logger.info("[RetryJob] No pending chunks found.")
            return {
                "run_at": run_at, "total_found": 0,
                "retried": 0, "recovered": 0, "still_failed": 0,
            }

        logger.info("[RetryJob] Found %d pending chunk(s).", total_found)
        retried = recovered = still_failed = 0

        for chunk in pending_chunks:
            chunk_id = str(chunk.id)
            try:
                result = EmbeddingService.generate_chunk_embedding(chunk_id)
                retried += 1
                if result.get("status") == "completed":
                    recovered += 1
                else:
                    still_failed += 1
            except Exception as exc:
                still_failed += 1
                logger.error("[RetryJob] pending chunk_id=%s  EXCEPTION: %s", chunk_id, exc)

        return {
            "run_at":       run_at,
            "total_found":  total_found,
            "retried":      retried,
            "recovered":    recovered,
            "still_failed": still_failed,
        }
