"""
services/feedback_service.py
─────────────────────────────
Business logic for:
  • Admin editorial reviews (ArticleReview)
  • Viewer helpfulness feedback (ArticleFeedback)

All methods return plain dicts ready to be serialised as JSON.
"""
import logging
from datetime import datetime, timezone
from typing import Optional

from app.extensions import db
from app.models.article import Article, ArticleStatus
from app.models.article_review import ArticleReview, ReviewOutcome
from app.models.article_feedback import ArticleFeedback
from app.models.user import User, UserRole
from app.exceptions import (
    ValidationError,
    ForbiddenError,
    NotFoundError,
)

logger = logging.getLogger(__name__)

_VALID_OUTCOMES = {o.value for o in ReviewOutcome}


# ─────────────────────────────────────────────────────────────
# FeedbackService
# ─────────────────────────────────────────────────────────────

class FeedbackService:
    """Static service class for all feedback / review operations."""

    # ════════════════════════════════════════════════════════
    # SECTION 1 – Admin Editorial Reviews
    # ════════════════════════════════════════════════════════

    @staticmethod
    def create_editorial_review(
        article_id: str,
        reviewer: User,
        outcome: str,
        review_note: Optional[str] = None,
        rating: Optional[int] = None,
    ) -> dict:
        """
        Record an admin editorial review for an article.

        Business rules:
          • Only admins can create editorial reviews.
          • Article must exist.
          • Outcome must be one of the ReviewOutcome enum values.
          • Rating, if provided, must be between 1 and 5.
          • An admin may review the same article multiple times (e.g.
            first requests changes, then approves after edits).
        """
        if reviewer.role != UserRole.ADMIN:
            raise ForbiddenError("Only admins can submit editorial reviews.")

        # Validate outcome
        if not outcome or outcome not in _VALID_OUTCOMES:
            raise ValidationError(
                f"outcome must be one of: {', '.join(_VALID_OUTCOMES)}"
            )

        # Validate rating
        if rating is not None and not (1 <= int(rating) <= 5):
            raise ValidationError("rating must be an integer between 1 and 5.")

        # Resolve article
        try:
            import uuid as _uuid
            uid = _uuid.UUID(str(article_id))
        except (ValueError, AttributeError):
            raise ValidationError("Invalid article_id format.")

        article = Article.query.get(uid)
        if not article:
            raise NotFoundError(f"Article '{article_id}' not found.")

        review = ArticleReview(
            article_id=uid,
            reviewer_id=reviewer.id,
            outcome=ReviewOutcome(outcome),
            review_note=review_note,
            rating=int(rating) if rating is not None else None,
        )
        db.session.add(review)
        db.session.commit()

        logger.info(
            "Editorial review created: article=%s outcome=%s reviewer=%s",
            article_id, outcome, reviewer.id,
        )
        return review.to_dict()

    @staticmethod
    def list_editorial_reviews(
        article_id: Optional[str] = None,
        outcome: Optional[str] = None,
        page: int = 1,
        limit: int = 20,
    ) -> dict:
        """
        List admin editorial reviews with optional filters.

        Parameters:
            article_id – filter to a specific article
            outcome    – filter by outcome value
            page       – page number (1-indexed)
            limit      – max records per page (capped at 100)
        """
        limit = min(limit, 100)
        query = ArticleReview.query.order_by(ArticleReview.created_at.desc())

        if article_id:
            try:
                import uuid as _uuid
                uid = _uuid.UUID(str(article_id))
                query = query.filter(ArticleReview.article_id == uid)
            except (ValueError, AttributeError):
                raise ValidationError("Invalid article_id format.")

        if outcome:
            if outcome not in _VALID_OUTCOMES:
                raise ValidationError(
                    f"outcome must be one of: {', '.join(_VALID_OUTCOMES)}"
                )
            query = query.filter(
                ArticleReview.outcome == ReviewOutcome(outcome)
            )

        pagination = query.paginate(page=page, per_page=limit, error_out=False)

        return {
            "reviews": [r.to_dict() for r in pagination.items],
            "page":    pagination.page,
            "pages":   pagination.pages,
            "total":   pagination.total,
        }

    @staticmethod
    def get_editorial_review(review_id: str) -> dict:
        """Fetch a single editorial review by its UUID."""
        try:
            import uuid as _uuid
            uid = _uuid.UUID(str(review_id))
        except (ValueError, AttributeError):
            raise ValidationError("Invalid review_id format.")

        review = ArticleReview.query.get(uid)
        if not review:
            raise NotFoundError(f"Editorial review '{review_id}' not found.")
        return review.to_dict()

    @staticmethod
    def get_reviews_for_article(article_id: str) -> list:
        """Return all editorial reviews for a given article (ordered newest first)."""
        try:
            import uuid as _uuid
            uid = _uuid.UUID(str(article_id))
        except (ValueError, AttributeError):
            raise ValidationError("Invalid article_id format.")

        article = Article.query.get(uid)
        if not article:
            raise NotFoundError(f"Article '{article_id}' not found.")

        reviews = (
            ArticleReview.query
            .filter_by(article_id=uid)
            .order_by(ArticleReview.created_at.desc())
            .all()
        )
        return [r.to_dict() for r in reviews]

    # ════════════════════════════════════════════════════════
    # SECTION 2 – Viewer Helpfulness Feedback
    # ════════════════════════════════════════════════════════

    @staticmethod
    def submit_viewer_feedback(
        article_id: str,
        is_helpful: bool,
        viewer: Optional[User] = None,
        viewer_name: Optional[str] = None,
        rating: Optional[int] = None,
        feedback_text: Optional[str] = None,
    ) -> dict:
        """
        Submit viewer helpfulness feedback for a published article.

        Business rules:
          • Article must be PUBLISHED.
          • is_helpful is required (True / False).
          • rating, if provided, must be 1–5.
          • viewer_name falls back to the authenticated user's name,
            then to "Anonymous Reader".
          • Duplicate feedback from the same authenticated user on the
            same article is rejected (soft-dedup).
        """
        try:
            import uuid as _uuid
            uid = _uuid.UUID(str(article_id))
        except (ValueError, AttributeError):
            raise ValidationError("Invalid article_id format.")

        article = Article.query.get(uid)
        if not article:
            raise NotFoundError(f"Article '{article_id}' not found.")

        if article.status != ArticleStatus.PUBLISHED:
            raise ValidationError("Feedback can only be submitted for published articles.")

        if is_helpful is None:
            raise ValidationError("is_helpful (true/false) is required.")

        if rating is not None and not (1 <= int(rating) <= 5):
            raise ValidationError("rating must be an integer between 1 and 5.")

        # Soft-dedup: prevent same authenticated viewer from double-rating
        if viewer:
            existing = ArticleFeedback.query.filter_by(
                article_id=uid, viewer_id=viewer.id
            ).first()
            if existing:
                raise ValidationError(
                    "You have already submitted feedback for this article."
                )

        # Resolve display name
        display_name = (
            viewer_name
            or (viewer.full_name if viewer else None)
            or "Anonymous Reader"
        )

        feedback = ArticleFeedback(
            article_id=uid,
            viewer_id=viewer.id if viewer else None,
            viewer_name=display_name,
            is_helpful=bool(is_helpful),
            rating=int(rating) if rating is not None else None,
            feedback_text=feedback_text,
        )
        db.session.add(feedback)
        db.session.commit()

        logger.info(
            "Viewer feedback created: article=%s is_helpful=%s viewer=%s",
            article_id, is_helpful, viewer.id if viewer else "anon",
        )
        return feedback.to_dict()

    @staticmethod
    def list_viewer_feedback(
        article_id: Optional[str] = None,
        is_helpful: Optional[bool] = None,
        page: int = 1,
        limit: int = 20,
    ) -> dict:
        """
        List viewer feedback with optional filters.

        Parameters:
            article_id – filter to a specific article
            is_helpful – filter by helpfulness (true / false)
            page       – page number
            limit      – max records per page (capped at 100)
        """
        limit = min(limit, 100)
        query = ArticleFeedback.query.order_by(ArticleFeedback.created_at.desc())

        if article_id:
            try:
                import uuid as _uuid
                uid = _uuid.UUID(str(article_id))
                query = query.filter(ArticleFeedback.article_id == uid)
            except (ValueError, AttributeError):
                raise ValidationError("Invalid article_id format.")

        if is_helpful is not None:
            query = query.filter(ArticleFeedback.is_helpful == bool(is_helpful))

        pagination = query.paginate(page=page, per_page=limit, error_out=False)

        return {
            "feedback": [f.to_dict() for f in pagination.items],
            "page":     pagination.page,
            "pages":    pagination.pages,
            "total":    pagination.total,
        }

    @staticmethod
    def get_feedback_for_article(article_id: str) -> dict:
        """
        Return aggregated + paginated viewer feedback for a single article.

        Aggregation includes:
          - total count, helpful count, unhelpful count
          - average rating
          - helpfulness percentage
        """
        try:
            import uuid as _uuid
            uid = _uuid.UUID(str(article_id))
        except (ValueError, AttributeError):
            raise ValidationError("Invalid article_id format.")

        article = Article.query.get(uid)
        if not article:
            raise NotFoundError(f"Article '{article_id}' not found.")

        feedbacks = (
            ArticleFeedback.query
            .filter_by(article_id=uid)
            .order_by(ArticleFeedback.created_at.desc())
            .all()
        )

        total       = len(feedbacks)
        helpful     = sum(1 for f in feedbacks if f.is_helpful)
        unhelpful   = total - helpful
        ratings     = [f.rating for f in feedbacks if f.rating is not None]
        avg_rating  = round(sum(ratings) / len(ratings), 2) if ratings else None
        helpful_pct = round((helpful / total) * 100, 1) if total else 0.0

        return {
            "article_id":       str(article_id),
            "article_title":    article.title,
            "total_feedback":   total,
            "helpful_count":    helpful,
            "unhelpful_count":  unhelpful,
            "helpful_pct":      helpful_pct,
            "avg_rating":       avg_rating,
            "items":            [f.to_dict() for f in feedbacks],
        }

    @staticmethod
    def delete_feedback(feedback_id: str, current_user: User) -> dict:
        """
        Delete a viewer feedback entry.

        Permissions:
          • Admin can delete any feedback.
          • Viewer/Editor can only delete their own feedback.
        """
        try:
            import uuid as _uuid
            uid = _uuid.UUID(str(feedback_id))
        except (ValueError, AttributeError):
            raise ValidationError("Invalid feedback_id format.")

        feedback = ArticleFeedback.query.get(uid)
        if not feedback:
            raise NotFoundError(f"Feedback '{feedback_id}' not found.")

        if current_user.role != UserRole.ADMIN:
            if feedback.viewer_id != current_user.id:
                raise ForbiddenError("You can only delete your own feedback.")

        db.session.delete(feedback)
        db.session.commit()
        return {"message": "Feedback deleted successfully.", "id": str(uid)}
