"""
models/article_review.py
─────────────────────────
Admin editorial review model.

When an admin reviews a pending article before publish/rejection they can:
  - Leave a comment (review_note)
  - Rate the article quality (1-5 stars)
  - Record the outcome (approved / rejected / changes_requested)

Every approve/reject action recorded here gives a full audit trail of
the editorial pipeline beyond the single rejection_note on Article itself.
"""
import enum
from app.extensions import db
from app.models.base import BaseModelMixin
from sqlalchemy.dialects.postgresql import UUID


class ReviewOutcome(str, enum.Enum):
    """Outcome of an admin editorial review."""
    APPROVED         = "approved"
    REJECTED         = "rejected"
    CHANGES_REQUESTED = "changes_requested"


class ArticleReview(db.Model, BaseModelMixin):
    """
    Admin editorial review attached to a specific article.

    Relationships:
        article  → Article  (many-to-one)
        reviewer → User     (many-to-one, the admin who reviewed)
    """
    __tablename__ = "article_reviews"

    article_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("articles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    reviewer_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    outcome = db.Column(
        db.Enum(ReviewOutcome, name="review_outcome_enum", native_enum=True,
                values_callable=lambda e: [m.value for m in e]),
        nullable=False,
        index=True,
    )
    # Optional rich comment left by the admin (separate from rejection_note on Article)
    review_note = db.Column(db.Text, nullable=True)
    # Quality rating for the article (1–5)
    rating = db.Column(db.SmallInteger, nullable=True)

    # ── Relationships ──
    article = db.relationship(
        "Article",
        backref=db.backref("editorial_reviews", lazy="dynamic", cascade="all, delete-orphan"),
    )
    reviewer = db.relationship(
        "User",
        foreign_keys=[reviewer_id],
        backref=db.backref("editorial_reviews_given", lazy="dynamic"),
    )

    # ── Serialisation ──

    def to_dict(self) -> dict:
        """Return a JSON-serialisable dict."""
        return {
            "id":           str(self.id),
            "article_id":   str(self.article_id),
            "article_title": self.article.title if self.article else None,
            "reviewer_id":  str(self.reviewer_id) if self.reviewer_id else None,
            "reviewer": (
                {
                    "id":        str(self.reviewer.id),
                    "full_name": self.reviewer.full_name,
                    "role":      self.reviewer.role.value if self.reviewer else None,
                }
                if self.reviewer
                else None
            ),
            "outcome":     self.outcome.value if isinstance(self.outcome, ReviewOutcome) else self.outcome,
            "review_note": self.review_note,
            "rating":      self.rating,
            "created_at":  self.created_at.isoformat() if self.created_at else None,
            "updated_at":  self.updated_at.isoformat() if self.updated_at else None,
        }
