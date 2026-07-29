import enum
import uuid
import re
from datetime import datetime, timezone

from app.extensions import db
from app.models.base import BaseModelMixin
from sqlalchemy.dialects.postgresql import UUID


class ArticleStatus(str, enum.Enum):
    """Lifecycle status of an article."""
    DRAFT = "draft"
    PENDING_REVIEW = "pending_review"
    PUBLISHED = "published"
    REJECTED = "rejected"
    ARCHIVED = "archived"
    CHANGES_REQUESTED = "changes_requested"


class ArticleType(str, enum.Enum):
    """Classification type of an article."""
    SOP = "sop"
    FAQ = "faq"
    PRODUCT = "product"
    GUIDE = "guide"


def _generate_slug(title: str) -> str:
    """
    Convert a title string into a URL-safe slug.

    Example:
        "Patient Registration SOP" → "patient-registration-sop"
    """
    slug = title.lower().strip()
    # Replace any non-alphanumeric character (except hyphens) with a hyphen
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"[\s_]+", "-", slug)
    slug = re.sub(r"-+", "-", slug)
    slug = slug.strip("-")
    return slug


class Article(db.Model, BaseModelMixin):
    """
    Article Model representing knowledge base articles.

    Supports full lifecycle: draft → pending_review → published/rejected → archived.
    Every update snapshot is stored in ArticleVersion for audit history.
    Slug is auto-generated from title and guaranteed to be unique.
    """
    __tablename__ = "articles"

    # Core content fields
    title = db.Column(db.String(512), nullable=False)
    slug = db.Column(db.String(600), unique=True, nullable=False, index=True)
    content = db.Column(db.Text, nullable=False)
    summary = db.Column(db.Text, nullable=True)

    # Classification & lifecycle
    status = db.Column(
        db.Enum(ArticleStatus, name="article_status_enum", native_enum=True,
                values_callable=lambda e: [m.value for m in e]),
        default=ArticleStatus.DRAFT,
        nullable=False,
        index=True
    )
    article_type = db.Column(
        db.Enum(ArticleType, name="article_type_enum", native_enum=True,
                values_callable=lambda e: [m.value for m in e]),
        nullable=False,
        index=True
    )

    # Product & Category
    product_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )
    category_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("categories.id", ondelete="SET NULL"),
        nullable=True,
        index=True
    )

    # Authorship & review
    author_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )
    reviewed_by = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )
    rejection_note = db.Column(db.Text, nullable=True)

    # Versioning
    version = db.Column(db.Integer, default=1, nullable=False)

    # Timestamps beyond base created_at / updated_at
    published_at = db.Column(db.DateTime(timezone=True), nullable=True)
    last_reviewed_at = db.Column(db.DateTime(timezone=True), nullable=True)

    # Relationships
    product = db.relationship("Product", back_populates="articles")
    category = db.relationship("Category", back_populates="articles")
    author = db.relationship(
        "User",
        foreign_keys=[author_id],
        backref=db.backref("authored_articles", lazy="dynamic")
    )
    reviewer = db.relationship(
        "User",
        foreign_keys=[reviewed_by],
        backref=db.backref("reviewed_articles", lazy="dynamic")
    )
    versions = db.relationship(
        "ArticleVersion",
        back_populates="article",
        cascade="all, delete-orphan",
        order_by="ArticleVersion.version_number",
        lazy="dynamic"
    )
    media_assets = db.relationship(
        "MediaAsset",
        back_populates="article",
        cascade="all, delete-orphan",
        lazy="select"
    )
    chunks = db.relationship(
        "ArticleChunk",
        back_populates="article",
        cascade="all, delete-orphan",
        order_by="ArticleChunk.chunk_index",
        lazy="dynamic",
    )

    # ------------------------------------------------------------------ #
    #  Slug helpers
    # ------------------------------------------------------------------ #

    @staticmethod
    def build_unique_slug(title: str, exclude_id: uuid.UUID = None) -> str:
        """
        Generate a unique slug derived from *title*.

        If a conflict exists, append a short UUID suffix:
            patient-registration-sop-3f2a
        """
        base_slug = _generate_slug(title)
        candidate = base_slug

        query = Article.query.filter(Article.slug == candidate)
        if exclude_id:
            query = query.filter(Article.id != exclude_id)

        counter = 1
        while query.first() is not None:
            suffix = str(uuid.uuid4()).split("-")[0]
            candidate = f"{base_slug}-{suffix}"
            query = Article.query.filter(Article.slug == candidate)
            if exclude_id:
                query = query.filter(Article.id != exclude_id)
            counter += 1
            if counter > 10:
                # Extreme collision guard – use full uuid4 tail
                candidate = f"{base_slug}-{uuid.uuid4().hex[:8]}"
                break

        return candidate

    # ------------------------------------------------------------------ #
    #  Serialisation
    # ------------------------------------------------------------------ #

    def to_dict(self, include_media: bool = False) -> dict:
        """Return a JSON-serialisable dict representation of this article."""
        data = {
            "id": str(self.id),
            "title": self.title,
            "slug": self.slug,
            "summary": self.summary,
            "content": self.content,
            "status": self.status.value if isinstance(self.status, ArticleStatus) else self.status,
            "article_type": (
                self.article_type.value
                if isinstance(self.article_type, ArticleType)
                else self.article_type
            ),
            "version": self.version,
            "product_id": str(self.product_id) if self.product_id else None,
            "category_id": str(self.category_id) if self.category_id else None,
            "product": {"id": str(self.product.id), "name": self.product.name, "slug": self.product.slug} if self.product else None,
            "category": {"id": str(self.category.id), "name": self.category.name, "slug": self.category.slug} if self.category else None,
            "author_id": str(self.author_id),
            "author": (
                {
                    "id": str(self.author.id),
                    "full_name": self.author.full_name,
                    "email": self.author.email,
                }
                if self.author
                else None
            ),
            "reviewed_by": str(self.reviewed_by) if self.reviewed_by else None,
            "rejection_note": self.rejection_note,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "published_at": self.published_at.isoformat() if self.published_at else None,
            "last_reviewed_at": (
                self.last_reviewed_at.isoformat() if self.last_reviewed_at else None
            ),
        }
        if include_media:
            data["media_assets"] = [asset.to_dict() for asset in self.media_assets]
        return data
