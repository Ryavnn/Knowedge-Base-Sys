"""
models/article_feedback.py
───────────────────────────
Viewer helpfulness feedback model.

Viewers (authenticated or anonymous-ish) can:
  - Rate whether an article was helpful (thumbs-up / thumbs-down boolean)
  - Give a 1–5 star rating
  - Leave a short free-text comment

One feedback record per (viewer_identifier, article) is enforced at the
service layer (not DB constraint) to allow anonymous feedback without
forcing sign-in.
"""
import enum
from app.extensions import db
from app.models.base import BaseModelMixin
from sqlalchemy.dialects.postgresql import UUID


class ArticleFeedback(db.Model, BaseModelMixin):
    """
    Viewer feedback on a published article.

    viewer_id is nullable to support anonymous/widget feedback.
    viewer_name is a display-friendly label (e.g. "Anonymous Reader").
    """
    __tablename__ = "article_feedback"

    article_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("articles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # Nullable: allows anonymous feedback from the widget
    viewer_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    # Display name submitted with the feedback (can be "Anonymous Reader")
    viewer_name = db.Column(db.String(255), nullable=True)

    # Core helpfulness flag
    is_helpful = db.Column(db.Boolean, nullable=False)

    # Optional 1–5 star rating
    rating = db.Column(db.SmallInteger, nullable=True)

    # Optional free-text comment
    feedback_text = db.Column(db.Text, nullable=True)

    # ── Relationships ──
    article = db.relationship(
        "Article",
        backref=db.backref("viewer_feedback", lazy="dynamic", cascade="all, delete-orphan"),
    )
    viewer = db.relationship(
        "User",
        foreign_keys=[viewer_id],
        backref=db.backref("feedback_given", lazy="dynamic"),
    )

    # ── Serialisation ──

    def to_dict(self) -> dict:
        """Return a JSON-serialisable dict."""
        return {
            "id":            str(self.id),
            "article_id":    str(self.article_id),
            "article_title": self.article.title if self.article else None,
            "article_slug":  self.article.slug if self.article else None,
            "viewer_id":     str(self.viewer_id) if self.viewer_id else None,
            "viewer_name":   self.viewer_name,
            "is_helpful":    self.is_helpful,
            "rating":        self.rating,
            "feedback_text": self.feedback_text,
            "created_at":    self.created_at.isoformat() if self.created_at else None,
            "updated_at":    self.updated_at.isoformat() if self.updated_at else None,
        }
