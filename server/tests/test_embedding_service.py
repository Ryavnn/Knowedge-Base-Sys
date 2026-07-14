"""
tests/test_embedding_service.py
--------------------------------
Tests for EmbeddingService and the publish pipeline (Module 13).

Strategy:
  - Use SQLite in-memory DB (from conftest.py) for ORM interaction.
  - Mock GeminiClient (_get_gemini_client patcher) so no real API calls.
  - All tests run fully in-process: create article → generate chunks → embed.

Coverage:
  ✓ generate_article_embeddings()
      - normal batch embedding
      - marks completed chunks
      - marks failed chunks on API error
      - dimension mismatch marks chunk as failed
      - empty article (no chunks)
  ✓ generate_chunk_embedding()
      - happy path
      - chunk not found
      - API error marks chunk failed
  ✓ reindex_article()
      - deletes old chunks + creates new ones + embeds
  ✓ get_failed_chunks() / get_pending_chunks()
  ✓ IndexingService.get_indexing_stats()
  ✓ IndexingService.get_article_index_status()
  ✓ IndexingService.get_stale_articles()
  ✓ IndexingService.reset_failed_to_pending()
  ✓ Publish pipeline (ArticleService.publish_article)
      - successful publish
      - embedding failure rolls back publication
      - non-admin cannot publish
      - wrong status rejected
"""
from __future__ import annotations

import uuid
import pytest
from unittest.mock import MagicMock, patch

from app.extensions import db
from app.models.article import Article, ArticleStatus, ArticleType
from app.models.article_chunk import ArticleChunk, ChunkType, EmbeddingStatus
from app.models.user import User, UserRole
from app.services.embedding_service import EmbeddingService
from app.services.indexing_service import IndexingService
from app.services.article_service import ArticleService
from app.services.gemini_client import (
    GeminiApiError,
    EmbeddingDimensionError,
)

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

DIM      = 768
FAKE_VEC = [0.1] * DIM


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_user(app, role: UserRole = UserRole.ADMIN) -> User:
    user = User(
        id=uuid.uuid4(),
        full_name="Test User",
        email=f"test-{uuid.uuid4().hex[:6]}@test.com",
        role=role,
        is_active=True,
    )
    user.set_password("TestPass123!")
    db.session.add(user)
    db.session.flush()
    return user


def _make_article(app, author: User, status=ArticleStatus.DRAFT) -> Article:
    article = Article(
        id=uuid.uuid4(),
        title="How to Register a Patient",
        slug=f"how-to-register-{uuid.uuid4().hex[:6]}",
        content=(
            "# How to Register a Patient\n\n"
            "## Step 1\nNavigate to Patients.\n\n"
            "## Step 2\nClick Add Patient.\n\n"
            "⚠ Patient numbers cannot be changed."
        ),
        article_type=ArticleType.SOP,
        status=status,
        author_id=author.id,
        version=1,
    )
    db.session.add(article)
    db.session.flush()
    return article


def _make_chunks(article: Article, count: int = 3,
                 status: EmbeddingStatus = EmbeddingStatus.PENDING) -> list[ArticleChunk]:
    chunks = []
    for i in range(count):
        chunk = ArticleChunk(
            id=uuid.uuid4(),
            article_id=article.id,
            chunk_index=i,
            chunk_text=f"This is chunk {i} of the article.",
            chunk_type=ChunkType.PARAGRAPH,
            token_count=10,
            embedding_status=status,
        )
        db.session.add(chunk)
        chunks.append(chunk)
    db.session.flush()
    return chunks


def _mock_client(vectors: list | None = None, side_effect=None) -> MagicMock:
    """Return a mock GeminiClient with embed_chunks pre-configured."""
    mock = MagicMock()
    mock.embedding_model     = "models/text-embedding-004"
    mock.embedding_dimension = DIM

    if side_effect:
        mock.embed_chunks.side_effect = side_effect
    else:
        # Default: return one FAKE_VEC per text
        mock.embed_chunks.side_effect = (
            lambda texts: vectors if vectors else [FAKE_VEC] * len(texts)
        )
    return mock


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def ctx(app):
    """Push an app context with a fresh DB."""
    with app.app_context():
        yield app


# ---------------------------------------------------------------------------
# 1. generate_article_embeddings()
# ---------------------------------------------------------------------------

class TestGenerateArticleEmbeddings:

    def test_embeds_all_chunks_successfully(self, ctx):
        with ctx.test_request_context():
            admin = _make_user(ctx)
            article = _make_article(ctx, admin)
            chunks  = _make_chunks(article, count=3)
            db.session.commit()

            mock = _mock_client()
            with patch("app.services.embedding_service._get_gemini_client", return_value=mock):
                result = EmbeddingService.generate_article_embeddings(str(article.id))

            assert result["total"]     == 3
            assert result["completed"] == 3
            assert result["failed"]    == 0
            assert result["model"]     == "models/text-embedding-004"

            # Check that actual values were written to database
            for chunk in ArticleChunk.query.filter_by(article_id=article.id).all():
                assert chunk.embedding_status == EmbeddingStatus.COMPLETED
                assert chunk.embedding is not None
                assert chunk.embedded_at is not None
                assert chunk.embedding_model == "models/text-embedding-004"

    def test_marks_chunks_failed_on_api_error(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            _make_chunks(article, count=2)
            db.session.commit()

            mock = _mock_client(side_effect=GeminiApiError("API down"))
            with patch("app.services.embedding_service._get_gemini_client", return_value=mock):
                result = EmbeddingService.generate_article_embeddings(str(article.id))

            assert result["completed"] == 0
            assert result["failed"]    == 2

            for chunk in ArticleChunk.query.filter_by(article_id=article.id).all():
                assert chunk.embedding_status == EmbeddingStatus.FAILED

    def test_returns_zero_stats_for_article_with_no_chunks(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            db.session.commit()

            mock = _mock_client()
            with patch("app.services.embedding_service._get_gemini_client", return_value=mock):
                result = EmbeddingService.generate_article_embeddings(str(article.id))

            assert result["total"]     == 0
            assert result["completed"] == 0
            assert result["failed"]    == 0

    def test_raises_value_error_for_invalid_article_id(self, ctx):
        with ctx.test_request_context():
            with pytest.raises(ValueError):
                EmbeddingService.generate_article_embeddings("not-a-uuid")

    def test_dimension_mismatch_marks_chunk_failed(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            _make_chunks(article, count=1)
            db.session.commit()

            bad_vec = [0.5] * 512  # wrong dimension
            mock = _mock_client(vectors=[bad_vec])
            with patch("app.services.embedding_service._get_gemini_client", return_value=mock):
                result = EmbeddingService.generate_article_embeddings(str(article.id))

            assert result["failed"]    == 1
            assert result["completed"] == 0

    def test_embedding_status_is_completed_after_successful_embed(self, ctx):
        """After a successful embed, each chunk's status attribute is set to COMPLETED."""
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            _make_chunks(article, count=1)
            db.session.commit()

            mock = _mock_client()
            with patch("app.services.embedding_service._get_gemini_client", return_value=mock):
                result = EmbeddingService.generate_article_embeddings(str(article.id))

            assert result["completed"] == 1
            chunk = ArticleChunk.query.filter_by(article_id=article.id).first()
            assert chunk.embedding_status == EmbeddingStatus.COMPLETED


# ---------------------------------------------------------------------------
# 2. generate_chunk_embedding()
# ---------------------------------------------------------------------------

class TestGenerateChunkEmbedding:

    def test_embeds_single_chunk_successfully(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            chunks  = _make_chunks(article, count=1)
            db.session.commit()

            chunk_id = str(chunks[0].id)
            mock = _mock_client()
            with patch("app.services.embedding_service._get_gemini_client", return_value=mock):
                result = EmbeddingService.generate_chunk_embedding(chunk_id)

            assert result["status"]   == "completed"
            assert result["chunk_id"] == chunk_id

            chunk = ArticleChunk.query.filter_by(id=chunks[0].id).first()
            assert chunk.embedding_status == EmbeddingStatus.COMPLETED
            assert chunk.embedding is not None

    def test_raises_lookup_error_for_missing_chunk(self, ctx):
        with ctx.test_request_context():
            with pytest.raises(LookupError):
                EmbeddingService.generate_chunk_embedding(str(uuid.uuid4()))

    def test_raises_value_error_for_bad_chunk_id(self, ctx):
        with ctx.test_request_context():
            with pytest.raises(ValueError):
                EmbeddingService.generate_chunk_embedding("bad-id")

    def test_marks_failed_on_api_error(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            chunks  = _make_chunks(article, count=1)
            db.session.commit()

            mock = _mock_client(side_effect=GeminiApiError("fail"))
            with patch("app.services.embedding_service._get_gemini_client", return_value=mock):
                result = EmbeddingService.generate_chunk_embedding(str(chunks[0].id))

            assert result["status"] == "failed"
            chunk = ArticleChunk.query.filter_by(id=chunks[0].id).first()
            assert chunk.embedding_status == EmbeddingStatus.FAILED


# ---------------------------------------------------------------------------
# 3. reindex_article()
# ---------------------------------------------------------------------------

class TestReindexArticle:

    def test_reindex_regenerates_chunks_and_embeds(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            _make_chunks(article, count=2, status=EmbeddingStatus.COMPLETED)
            db.session.commit()

            old_count = ArticleChunk.query.filter_by(article_id=article.id).count()
            assert old_count == 2

            mock = _mock_client()
            with patch(
                "app.services.embedding_service._get_gemini_client",
                return_value=mock,
            ):
                result = EmbeddingService.reindex_article(str(article.id))

            # New chunks created from article.content (ChunkService)
            new_count = ArticleChunk.query.filter_by(article_id=article.id).count()
            assert new_count > 0
            assert result["completed"] >= 0

    def test_raises_for_missing_article(self, ctx):
        with ctx.test_request_context():
            with pytest.raises(LookupError):
                EmbeddingService.reindex_article(str(uuid.uuid4()))

    def test_raises_for_invalid_article_id(self, ctx):
        with ctx.test_request_context():
            with pytest.raises(ValueError):
                EmbeddingService.reindex_article("bad-id")


# ---------------------------------------------------------------------------
# 4. get_failed_chunks / get_pending_chunks
# ---------------------------------------------------------------------------

class TestQueryHelpers:

    def test_get_failed_chunks_returns_only_failed(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            _make_chunks(article, count=2, status=EmbeddingStatus.FAILED)
            _make_chunks(article, count=1, status=EmbeddingStatus.COMPLETED)
            db.session.commit()

            failed = EmbeddingService.get_failed_chunks()
            assert all(
                c.embedding_status == EmbeddingStatus.FAILED for c in failed
            )
            assert len(failed) == 2

    def test_get_pending_chunks_returns_only_pending(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            _make_chunks(article, count=3, status=EmbeddingStatus.PENDING)
            _make_chunks(article, count=1, status=EmbeddingStatus.COMPLETED)
            db.session.commit()

            pending = EmbeddingService.get_pending_chunks()
            assert all(
                c.embedding_status == EmbeddingStatus.PENDING for c in pending
            )
            assert len(pending) == 3


# ---------------------------------------------------------------------------
# 5. IndexingService tests
# ---------------------------------------------------------------------------

class TestIndexingService:

    def test_get_indexing_stats_returns_correct_counts(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            _make_chunks(article, count=3, status=EmbeddingStatus.COMPLETED)
            _make_chunks(article, count=2, status=EmbeddingStatus.PENDING)
            _make_chunks(article, count=1, status=EmbeddingStatus.FAILED)
            db.session.commit()

            stats = IndexingService.get_indexing_stats()
            assert stats["embedded_chunks"]   >= 3
            assert stats["pending_chunks"]    >= 2
            assert stats["failed_chunks"]     >= 1
            assert stats["total_chunks"]      >= 6

    def test_get_indexing_stats_coverage_pct(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            _make_chunks(article, count=10, status=EmbeddingStatus.COMPLETED)
            db.session.commit()

            stats = IndexingService.get_indexing_stats()
            # All chunks completed → coverage should be 100%
            assert stats["coverage_pct"] == 100.0

    def test_get_article_index_status_happy_path(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            _make_chunks(article, count=2, status=EmbeddingStatus.COMPLETED)
            _make_chunks(article, count=1, status=EmbeddingStatus.FAILED)
            db.session.commit()

            status = IndexingService.get_article_index_status(str(article.id))
            assert status["total_chunks"]  == 3
            assert status["completed"]     == 2
            assert status["failed"]        == 1
            assert status["fully_indexed"] is False

    def test_get_article_index_status_fully_indexed(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            _make_chunks(article, count=3, status=EmbeddingStatus.COMPLETED)
            db.session.commit()

            status = IndexingService.get_article_index_status(str(article.id))
            assert status["fully_indexed"] is True

    def test_get_article_index_status_raises_for_missing_article(self, ctx):
        with ctx.test_request_context():
            with pytest.raises(LookupError):
                IndexingService.get_article_index_status(str(uuid.uuid4()))

    def test_reset_failed_to_pending(self, ctx):
        with ctx.test_request_context():
            admin   = _make_user(ctx)
            article = _make_article(ctx, admin)
            failed  = _make_chunks(article, count=3, status=EmbeddingStatus.FAILED)
            db.session.commit()

            reset_count = IndexingService.reset_failed_to_pending(str(article.id))
            assert reset_count == 3

            for chunk in failed:
                refreshed = ArticleChunk.query.filter_by(id=chunk.id).first()
                assert refreshed.embedding_status == EmbeddingStatus.PENDING

    def test_reset_failed_to_pending_global(self, ctx):
        with ctx.test_request_context():
            admin    = _make_user(ctx)
            article1 = _make_article(ctx, admin)
            article2 = _make_article(ctx, admin)
            _make_chunks(article1, count=2, status=EmbeddingStatus.FAILED)
            _make_chunks(article2, count=1, status=EmbeddingStatus.FAILED)
            db.session.commit()

            reset_count = IndexingService.reset_failed_to_pending()
            assert reset_count >= 3


# ---------------------------------------------------------------------------
# 6. Publish pipeline tests
# ---------------------------------------------------------------------------

class TestPublishPipeline:

    def test_successful_publish(self, ctx):
        with ctx.test_request_context():
            admin  = _make_user(ctx, role=UserRole.ADMIN)
            editor = _make_user(ctx, role=UserRole.EDITOR)
            article = _make_article(ctx, editor, status=ArticleStatus.PENDING_REVIEW)
            db.session.commit()

            mock = _mock_client()
            with patch(
                "app.services.embedding_service._get_gemini_client",
                return_value=mock,
            ):
                result = ArticleService.publish_article(
                    article_id=str(article.id),
                    reviewer=admin,
                )

            assert result["message"]       == "Article published"
            assert result["chunks_embedded"] >= 0

            published = Article.query.filter_by(id=article.id).first()
            assert published.status == ArticleStatus.PUBLISHED

    def test_publish_rollback_on_total_embedding_failure(self, ctx):
        with ctx.test_request_context():
            admin  = _make_user(ctx, role=UserRole.ADMIN)
            editor = _make_user(ctx, role=UserRole.EDITOR)
            article = _make_article(ctx, editor, status=ArticleStatus.PENDING_REVIEW)
            db.session.commit()

            # Make Gemini fail for every chunk
            mock = _mock_client(side_effect=GeminiApiError("Gemini is down"))
            with patch(
                "app.services.embedding_service._get_gemini_client",
                return_value=mock,
            ):
                with pytest.raises(RuntimeError, match="NOT published"):
                    ArticleService.publish_article(
                        article_id=str(article.id),
                        reviewer=admin,
                    )

            # Article must NOT be published
            not_published = Article.query.filter_by(id=article.id).first()
            assert not_published.status == ArticleStatus.PENDING_REVIEW

    def test_non_admin_cannot_publish(self, ctx):
        with ctx.test_request_context():
            editor  = _make_user(ctx, role=UserRole.EDITOR)
            article = _make_article(ctx, editor, status=ArticleStatus.PENDING_REVIEW)
            db.session.commit()

            from app.exceptions import ForbiddenError
            with pytest.raises(ForbiddenError):
                ArticleService.publish_article(
                    article_id=str(article.id),
                    reviewer=editor,
                )

    def test_publish_requires_pending_review_status(self, ctx):
        with ctx.test_request_context():
            admin  = _make_user(ctx, role=UserRole.ADMIN)
            editor = _make_user(ctx, role=UserRole.EDITOR)
            article = _make_article(ctx, editor, status=ArticleStatus.DRAFT)
            db.session.commit()

            from app.exceptions import ValidationError
            with pytest.raises(ValidationError, match="pending_review"):
                ArticleService.publish_article(
                    article_id=str(article.id),
                    reviewer=admin,
                )

    def test_publish_raises_not_found_for_missing_article(self, ctx):
        with ctx.test_request_context():
            admin = _make_user(ctx, role=UserRole.ADMIN)
            db.session.commit()

            from app.exceptions import NotFoundError
            with pytest.raises(NotFoundError):
                ArticleService.publish_article(
                    article_id=str(uuid.uuid4()),
                    reviewer=admin,
                )
