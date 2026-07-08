import uuid
from app.extensions import db
from sqlalchemy.dialects.postgresql import UUID


class ArticleVersion(db.Model):
    """
    ArticleVersion – immutable audit record created before every article update.

    Stores a full snapshot of the article's content, title, and summary at the
    moment the update was requested.  The version_number mirrors the article's
    version counter at the time the snapshot was taken (i.e. the *old* version).

    No BaseModelMixin: we intentionally omit updated_at because version records
    are append-only and must never be mutated.
    """
    __tablename__ = "article_versions"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    article_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("articles.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # The version number this snapshot represents (the pre-update version)
    version_number = db.Column(db.Integer, nullable=False)

    # Full content snapshot stored as a JSON document for portability
    content_snapshot = db.Column(db.JSON, nullable=False)

    changed_by = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True
    )

    change_summary = db.Column(db.Text, nullable=True)

    created_at = db.Column(
        db.DateTime(timezone=True),
        default=db.func.now(),
        nullable=False
    )

    # Relationships
    article = db.relationship("Article", back_populates="versions")
    editor = db.relationship(
        "User",
        foreign_keys=[changed_by],
        backref=db.backref("article_versions_created", lazy="dynamic")
    )

    def to_dict(self) -> dict:
        """Return a JSON-serialisable representation of this version snapshot."""
        return {
            "id": str(self.id),
            "article_id": str(self.article_id),
            "version_number": self.version_number,
            "content_snapshot": self.content_snapshot,
            "changed_by": str(self.changed_by) if self.changed_by else None,
            "change_summary": self.change_summary,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
