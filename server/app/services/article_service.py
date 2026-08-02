import logging
import uuid
from datetime import datetime, timezone
from typing import Optional

from app.extensions import db
from app.models.article import Article, ArticleStatus, ArticleType
from app.models.article_version import ArticleVersion
from app.models.media_asset import MediaAsset
from app.models.user import User, UserRole
from app.exceptions import (
    ValidationError,
    ForbiddenError,
    NotFoundError,
)
from app.services.chunk_service import ChunkService

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────
# Validation helpers
# ─────────────────────────────────────────────────────────────

_VALID_ARTICLE_TYPES = {t.value for t in ArticleType}
_VALID_STATUSES = {s.value for s in ArticleStatus}


def _assert_editor_or_admin(user: User) -> None:
    """Raise ForbiddenError unless the user is an editor or admin."""
    if user.role not in (UserRole.EDITOR, UserRole.ADMIN):
        raise ForbiddenError("Only editors and admins can perform this action.")


def _assert_owns_or_admin(article: Article, user: User) -> None:
    """Raise ForbiddenError if user is an editor who does not own the article."""
    if user.role == UserRole.ADMIN:
        return
    if str(article.author_id) != str(user.id):
        raise ForbiddenError("You do not have permission to modify this article.")


# ─────────────────────────────────────────────────────────────
# ArticleService
# ─────────────────────────────────────────────────────────────

class ArticleService:
    """
    All article business logic lives here.  Routes are thin adapters that
    call these static methods and return the resulting dicts as JSON.
    """

    # ── Create ──────────────────────────────────────────────

    @staticmethod
    def create_article(
        title: str,
        content: str,
        article_type: str,
        product_id: str,
        category_id: str,
        summary: Optional[str],
        author: User,
    ) -> dict:
        """
        Create a new article in DRAFT status.

        Business rules:
          • Only editors and admins may create articles.
          • Slug is auto-generated and guaranteed unique.
          • version starts at 1.
          • Any media URLs embedded in content are automatically linked to
            this article by scanning the content after save.
        """
        _assert_editor_or_admin(author)

        # ── Validate inputs ──
        if not title or not title.strip():
            raise ValidationError("title is required.")
        if not content or not content.strip():
            raise ValidationError("content is required.")
        if not article_type:
            raise ValidationError("article_type is required.")
        if not product_id:
            raise ValidationError("product_id is required.")
        if not category_id:
            raise ValidationError("category_id is required.")
        if article_type not in _VALID_ARTICLE_TYPES:
            raise ValidationError(
                f"Invalid article_type '{article_type}'. "
                f"Valid values: {sorted(_VALID_ARTICLE_TYPES)}"
            )

        slug = Article.build_unique_slug(title.strip())

        article = Article(
            title=title.strip(),
            slug=slug,
            content=content.strip(),
            summary=summary.strip() if summary else None,
            article_type=ArticleType(article_type),
            product_id=product_id,
            category_id=category_id,
            status=ArticleStatus.DRAFT,
            author_id=author.id,
            version=1,
        )

        try:
            db.session.add(article)
            db.session.flush()  # Assign article.id before linking media

            # Scan content for embedded media URLs and link them to this article
            from app.services.media_service import MediaService
            MediaService.link_assets_from_content(
                article_id=article.id,
                content=content.strip(),
                uploader_id=author.id,
            )

            # [RAG PIPELINE PAUSED - Token Cost Savings]
            # ChunkService.regenerate_article_chunks(article)

            db.session.commit()
            logger.info(
                "Article created: id=%s slug=%s author=%s",
                article.id, article.slug, author.email
            )
        except ValidationError:
            db.session.rollback()
            raise
        except Exception as exc:
            db.session.rollback()
            logger.error("Failed to create article: %s", exc)
            raise

        return {
            "id": str(article.id),
            "slug": article.slug,
            "status": article.status.value,
            "version": article.version,
        }

    # ── Update ──────────────────────────────────────────────

    @staticmethod
    def update_article(
        article_id: str,
        current_user: User,
        title: Optional[str] = None,
        summary: Optional[str] = None,
        content: Optional[str] = None,
        article_type: Optional[str] = None,
        product_id: Optional[str] = None,
        category_id: Optional[str] = None,
        change_summary: Optional[str] = None,
    ) -> dict:
        """
        Update an existing article.

        Business rules:
          • Only editors (own article) or admins (any article) may update.
          • A version snapshot is always created BEFORE the update is applied.
          • The article's version counter is incremented.
          • If the title changes the slug is regenerated to stay in sync.
          • Any newly embedded media URLs in the updated content are
            automatically linked to this article.
        """
        _assert_editor_or_admin(current_user)

        article = ArticleService._get_article_by_id(article_id)
        _assert_owns_or_admin(article, current_user)

        # Validate at least one field is being changed
        if title is None and summary is None and content is None and article_type is None and product_id is None and category_id is None:
            raise ValidationError(
                "At least one field must be provided for update."
            )

        # ── Snapshot BEFORE update ──
        ArticleService.create_version(
            article=article,
            changed_by=current_user.id,
            change_summary=change_summary,
        )

        # ── Apply changes ──
        if title is not None:
            title = title.strip()
            if not title:
                raise ValidationError("title cannot be blank.")
            if title != article.title:
                article.title = title
                article.slug = Article.build_unique_slug(title, exclude_id=article.id)

        if summary is not None:
            article.summary = summary.strip() or None

        if content is not None:
            content = content.strip()
            if not content:
                raise ValidationError("content cannot be blank.")
            article.content = content

        if article_type is not None:
            if article_type not in _VALID_ARTICLE_TYPES:
                raise ValidationError(f"Invalid article_type '{article_type}'.")
            article.article_type = ArticleType(article_type)
            
        if product_id is not None:
            article.product_id = product_id

        if category_id is not None:
            article.category_id = category_id

        article.version += 1

        try:
            db.session.flush()

            # Scan updated content for newly embedded media URLs and link them
            if content is not None:
                from app.services.media_service import MediaService
                MediaService.link_assets_from_content(
                    article_id=article.id,
                    content=content.strip(),
                    uploader_id=current_user.id,
                )

            # [RAG PIPELINE PAUSED - Token Cost Savings]
            # ChunkService.regenerate_article_chunks(article)

            db.session.commit()
            logger.info(
                "Article updated: id=%s new_version=%s by=%s",
                article.id, article.version, current_user.email
            )
        except Exception as exc:
            db.session.rollback()
            logger.error("Failed to update article %s: %s", article_id, exc)
            raise

        return {"message": "Article updated", "version": article.version}

    # ── Read / List ─────────────────────────────────────────

    @staticmethod
    def get_article(slug: str, current_user: Optional[User]) -> dict:
        """
        Retrieve a single article by slug.

        Visibility rules:
          • Admin  → any article regardless of status.
          • Editor → own articles (any status) OR published articles.
          • Viewer or Unauthenticated → published articles only.
        """
        article = Article.query.filter_by(slug=slug).first()
        if not article:
            raise NotFoundError(f"Article with slug '{slug}' not found.")

        # ── Access control ──
        if current_user and current_user.role == UserRole.ADMIN:
            pass  # Full access
        elif current_user and current_user.role == UserRole.EDITOR:
            is_own = str(article.author_id) == str(current_user.id)
            if not is_own and article.status != ArticleStatus.PUBLISHED:
                raise ForbiddenError("You do not have permission to view this article.")
        else:
            # Viewer or Unauthenticated
            if article.status != ArticleStatus.PUBLISHED:
                raise ForbiddenError("You do not have permission to view this article.")

        # Fetch adjacent articles for navigation
        prev_article = None
        next_article = None
        if article.category_id and article.status == ArticleStatus.PUBLISHED:
            # Only provide navigation for published articles within the same category
            prev_model = Article.query.filter(
                Article.category_id == article.category_id,
                Article.created_at < article.created_at,
                Article.status == ArticleStatus.PUBLISHED
            ).order_by(Article.created_at.desc()).first()
            
            next_model = Article.query.filter(
                Article.category_id == article.category_id,
                Article.created_at > article.created_at,
                Article.status == ArticleStatus.PUBLISHED
            ).order_by(Article.created_at.asc()).first()
            
            if prev_model:
                prev_article = {"title": prev_model.title, "slug": prev_model.slug}
            if next_model:
                next_article = {"title": next_model.title, "slug": next_model.slug}

        result = article.to_dict(include_media=True)
        result["previous_article"] = prev_article
        result["next_article"] = next_article

        return result

    @staticmethod
    def list_articles(
        current_user: Optional[User],
        status: Optional[str] = None,
        article_type: Optional[str] = None,
        q: Optional[str] = None,
        page: int = 1,
        limit: int = 20,
        mine: bool = False,
    ) -> dict:
        """
        List articles with optional filters and full-text search on title/summary.

        Visibility rules:
          • Admin  → all articles.
          • Editor → own articles + published articles.
          • Viewer → published articles only.
        """
        # ── Build base query ──
        query = Article.query

        if mine:
            if not current_user:
                return {"articles": [], "page": 1, "pages": 1, "total": 0}
            # Override for "My Articles" views: strictly the user's own articles
            query = query.filter(Article.author_id == current_user.id)
        else:
            if current_user and current_user.role == UserRole.ADMIN:
                pass  # No row-level filter needed
            elif current_user and current_user.role == UserRole.EDITOR:
                from sqlalchemy import or_
                query = query.filter(
                    or_(
                        Article.author_id == current_user.id,
                        Article.status == ArticleStatus.PUBLISHED,
                    )
                )
            else:
                query = query.filter(Article.status == ArticleStatus.PUBLISHED)

        # ── Apply filters ──
        if status:
            if status not in _VALID_STATUSES:
                raise ValidationError(
                    f"Invalid status '{status}'. Valid values: {sorted(_VALID_STATUSES)}"
                )
            query = query.filter(Article.status == ArticleStatus(status))

        if article_type:
            if article_type not in _VALID_ARTICLE_TYPES:
                raise ValidationError(
                    f"Invalid article_type '{article_type}'. "
                    f"Valid values: {sorted(_VALID_ARTICLE_TYPES)}"
                )
            query = query.filter(Article.article_type == ArticleType(article_type))

        if q and q.strip():
            term = f"%{q.strip()}%"
            from sqlalchemy import or_
            query = query.filter(
                or_(
                    Article.title.ilike(term),
                    Article.summary.ilike(term),
                )
            )

        # ── Pagination ──
        page = max(1, page)
        limit = min(max(1, limit), 100)  # cap at 100 per page

        total = query.count()
        articles = (
            query.order_by(Article.created_at.desc())
            .offset((page - 1) * limit)
            .limit(limit)
            .all()
        )
        pages = max(1, -(-total // limit))  # ceiling division

        return {
            "articles": [a.to_dict() for a in articles],
            "page": page,
            "pages": pages,
            "total": total,
        }

    # ── Versioning ──────────────────────────────────────────

    @staticmethod
    def create_version(
        article: Article,
        changed_by: uuid.UUID,
        change_summary: Optional[str] = None,
    ) -> ArticleVersion:
        """
        Persist a pre-update snapshot of the article into article_versions.

        Called internally by update_article() – never called directly from routes.
        """
        snapshot = {
            "title": article.title,
            "summary": article.summary,
            "content": article.content,
        }
        version_record = ArticleVersion(
            article_id=article.id,
            version_number=article.version,
            content_snapshot=snapshot,
            changed_by=changed_by,
            change_summary=change_summary,
        )
        db.session.add(version_record)
        # NOTE: caller is responsible for committing the session.
        return version_record

    @staticmethod
    def get_versions(article_id: str, current_user: User) -> list[dict]:
        """Return the full version history for an article."""
        article = ArticleService._get_article_by_id(article_id)
        _assert_owns_or_admin(article, current_user)

        versions = (
            ArticleVersion.query
            .filter_by(article_id=article.id)
            .order_by(ArticleVersion.version_number.asc())
            .all()
        )
        return [v.to_dict() for v in versions]

    # ── Publish Pipeline (Module 13)  ────────────────────────────

    @staticmethod
    def publish_article(article_id: str, reviewer: User) -> dict:
        """
        Approve and publish an article through the full embedding pipeline.

        Publish flow:
            pending_review
            ↓ regenerate chunks
            ↓ generate embeddings via Gemini
            ↓ store vectors in pgvector
            ↓ mark chunks 'completed'
            ↓ set status = published
            ↓ return success

        If embedding fails at any point:
            • Article status remains pending_review (NOT published).
            • Exception is raised for the route to surface as HTTP 502.

        Permissions:
            • Admin only.

        Args:
            article_id: UUID string of the article to publish.
            reviewer:   User performing the approval action.

        Returns:
            {
                "message":         "Article published",
                "article_id":      str,
                "slug":            str,
                "version":         int,
                "chunks_embedded": int,
            }

        Raises:
            ForbiddenError:  Reviewer is not an admin.
            ValidationError: Article is not in pending_review status.
            NotFoundError:   Article not found.
            RuntimeError:    Embedding failed; article NOT published.
        """
        from app.services.embedding_service import EmbeddingService
        from app.services.gemini_client import GeminiApiError

        if reviewer.role != UserRole.ADMIN:
            raise ForbiddenError("Only admins can publish articles.")

        article = ArticleService._get_article_by_id(article_id)

        if article.status != ArticleStatus.PENDING_REVIEW:
            raise ValidationError(
                f"Article must be in 'pending_review' status to publish. "
                f"Current status: {article.status.value}"
            )

        logger.info(
            "publish_article: STARTED  article_id=%s slug=%s reviewer=%s",
            article.id, article.slug, reviewer.email,
        )

        try:
            # Step 1: Regenerate fresh chunks from current content
            ChunkService.regenerate_article_chunks(article)
            db.session.commit()

            # Step 2: Generate embeddings via OpenRouter (raises on total failure)
            result = EmbeddingService.generate_article_embeddings(str(article.id))
            if result["failed"] > 0 and result["completed"] == 0:
                raise RuntimeError(f"All {result['failed']} chunk(s) failed to embed.")

            # Step 3: Mark article as published
            article.status           = ArticleStatus.PUBLISHED
            article.reviewed_by      = reviewer.id
            article.last_reviewed_at = datetime.now(timezone.utc)
            article.published_at     = datetime.now(timezone.utc)
            db.session.commit()

            logger.info(
                "publish_article: PUBLISHED  article_id=%s slug=%s reviewer=%s "
                "chunks_embedded=%d chunks_total=%d",
                article.id, article.slug, reviewer.email,
                result["completed"], result["total"],
            )

            return {
                "message":         "Article published",
                "article_id":      str(article.id),
                "slug":            article.slug,
                "version":         article.version,
                "chunks_embedded": result["completed"],
                "chunks_total":    result["total"],
            }

        except Exception as exc:
            db.session.rollback()
            logger.error(
                "publish_article: UNEXPECTED ERROR article_id=%s: %s",
                article.id, exc,
            )
            raise

    # ── Private helpers ─────────────────────────────────────────

    @staticmethod
    def _get_article_by_id(article_id: str) -> Article:
        """Fetch an Article by UUID string; raise NotFoundError if missing."""
        try:
            uid = uuid.UUID(str(article_id))
        except (ValueError, AttributeError):
            raise ValidationError("Invalid article ID format.")

        article = Article.query.filter_by(id=uid).first()
        if not article:
            raise NotFoundError("Article not found.")
        return article

    # _attach_media removed – media linking is now handled automatically
    # by MediaService.link_assets_from_content() which scans the article
    # content for embedded media URLs after each create / update.
