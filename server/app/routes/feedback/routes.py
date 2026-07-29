"""
routes/feedback/routes.py
──────────────────────────
Feedback & Reviews REST endpoints.

Viewer Feedback (public or authenticated):
  POST   /api/v1/feedback/articles/<article_id>       – Submit viewer helpfulness feedback
  GET    /api/v1/feedback/articles/<article_id>       – Get aggregated feedback for an article
  GET    /api/v1/feedback                             – List all feedback (admin/editor)
  DELETE /api/v1/feedback/<feedback_id>               – Delete feedback (admin or owner)

Admin Editorial Reviews (admin only):
  POST   /api/v1/feedback/reviews                     – Create editorial review
  GET    /api/v1/feedback/reviews                     – List editorial reviews
  GET    /api/v1/feedback/reviews/<review_id>         – Get a single review
  GET    /api/v1/feedback/articles/<article_id>/reviews – Get all reviews for one article
"""

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, current_user, get_jwt_identity

from app.services.feedback_service import FeedbackService
from app.exceptions import (
    ValidationError,
    ForbiddenError,
    NotFoundError,
    ApiException,
)

feedback_bp = Blueprint("feedback", __name__)


# ─────────────────────────────────────────────────────────────
# Error handler
# ─────────────────────────────────────────────────────────────

@feedback_bp.errorhandler(ApiException)
def handle_api_exception(error: ApiException):
    response = jsonify(error.to_dict())
    response.status_code = error.status_code
    return response


# ─────────────────────────────────────────────────────────────
# VIEWER HELPFULNESS FEEDBACK
# ─────────────────────────────────────────────────────────────

@feedback_bp.route("/articles/<uuid:article_id>", methods=["POST"])
@jwt_required(optional=True)
def submit_feedback(article_id):
    """
    Submit helpfulness feedback for a published article.

    Authentication: optional (anonymous allowed via widget).

    Request body (JSON):
        is_helpful    (bool, required) – true / false
        rating        (int, optional)  – 1 to 5 stars
        feedback_text (str, optional)  – free-text comment
        viewer_name   (str, optional)  – display name for anonymous users

    Response 201:
        { ArticleFeedback.to_dict() }
    """
    data = request.get_json(silent=True) or {}

    is_helpful_raw = data.get("is_helpful")
    if is_helpful_raw is None:
        return jsonify({"message": "is_helpful (true/false) is required."}), 400

    # Coerce is_helpful to bool (handles JSON true/false and strings)
    if isinstance(is_helpful_raw, str):
        is_helpful = is_helpful_raw.lower() in ("true", "1", "yes")
    else:
        is_helpful = bool(is_helpful_raw)

    try:
        result = FeedbackService.submit_viewer_feedback(
            article_id=str(article_id),
            is_helpful=is_helpful,
            viewer=current_user,              # None when unauthenticated
            viewer_name=data.get("viewer_name"),
            rating=data.get("rating"),
            feedback_text=data.get("feedback_text"),
        )
        return jsonify(result), 201
    except (ValidationError, ForbiddenError, NotFoundError) as exc:
        return jsonify({"message": str(exc)}), exc.status_code


@feedback_bp.route("/articles/<uuid:article_id>", methods=["GET"])
@jwt_required(optional=True)
def get_article_feedback(article_id):
    """
    Return aggregated viewer feedback for a specific article.

    Response 200:
        {
          article_id, article_title,
          total_feedback, helpful_count, unhelpful_count,
          helpful_pct, avg_rating,
          items: [ ... ]
        }
    """
    try:
        result = FeedbackService.get_feedback_for_article(str(article_id))
        return jsonify(result), 200
    except (ValidationError, NotFoundError) as exc:
        return jsonify({"message": str(exc)}), exc.status_code


@feedback_bp.route("", methods=["GET"])
@jwt_required()
def list_feedback():
    """
    List all viewer feedback with optional filters.

    Permissions: admin, editor (editors see all feedback on published articles).

    Query params:
        article_id  – UUID filter
        is_helpful  – true / false
        page        – default 1
        limit       – default 20 (max 100)

    Response 200:
        { feedback: [...], page, pages, total }
    """
    from app.models.user import UserRole
    if current_user.role not in (UserRole.ADMIN, UserRole.EDITOR):
        return jsonify({"message": "Permission denied."}), 403

    article_id  = request.args.get("article_id")
    is_helpful_raw = request.args.get("is_helpful")
    is_helpful  = None
    if is_helpful_raw is not None:
        is_helpful = is_helpful_raw.lower() in ("true", "1")

    try:
        page  = int(request.args.get("page", 1))
        limit = int(request.args.get("limit", 20))
    except (ValueError, TypeError):
        page, limit = 1, 20

    try:
        result = FeedbackService.list_viewer_feedback(
            article_id=article_id,
            is_helpful=is_helpful,
            page=page,
            limit=limit,
        )
        return jsonify(result), 200
    except ValidationError as exc:
        return jsonify({"message": str(exc)}), 400


@feedback_bp.route("/<uuid:feedback_id>", methods=["DELETE"])
@jwt_required()
def delete_feedback(feedback_id):
    """
    Delete a viewer feedback entry.

    Permissions: admin (any), viewer/editor (own feedback).

    Response 200:
        { message: "Feedback deleted successfully.", id: "..." }
    """
    try:
        result = FeedbackService.delete_feedback(
            feedback_id=str(feedback_id),
            current_user=current_user,
        )
        return jsonify(result), 200
    except (ValidationError, ForbiddenError, NotFoundError) as exc:
        return jsonify({"message": str(exc)}), exc.status_code


# ─────────────────────────────────────────────────────────────
# ADMIN EDITORIAL REVIEWS
# ─────────────────────────────────────────────────────────────

@feedback_bp.route("/reviews", methods=["POST"])
@jwt_required()
def create_editorial_review():
    """
    Submit an editorial review for an article (admin only).

    Request body (JSON):
        article_id   (str, required) – UUID of the article being reviewed
        outcome      (str, required) – approved | rejected | changes_requested
        review_note  (str, optional) – detailed feedback for the editor
        rating       (int, optional) – 1 to 5

    Response 201:
        { ArticleReview.to_dict() }
    """
    data = request.get_json(silent=True) or {}

    article_id  = data.get("article_id", "").strip()
    outcome     = data.get("outcome", "").strip()
    review_note = data.get("review_note")
    rating      = data.get("rating")

    if not article_id:
        return jsonify({"message": "article_id is required."}), 400
    if not outcome:
        return jsonify({"message": "outcome is required."}), 400

    try:
        result = FeedbackService.create_editorial_review(
            article_id=article_id,
            reviewer=current_user,
            outcome=outcome,
            review_note=review_note,
            rating=rating,
        )
        return jsonify(result), 201
    except (ValidationError, ForbiddenError, NotFoundError) as exc:
        return jsonify({"message": str(exc)}), exc.status_code


@feedback_bp.route("/reviews", methods=["GET"])
@jwt_required()
def list_editorial_reviews():
    """
    List admin editorial reviews with optional filters.

    Permissions: admin (all), editor (own articles only — filtered at service layer).

    Query params:
        article_id – UUID filter
        outcome    – approved | rejected | changes_requested
        page       – default 1
        limit      – default 20 (max 100)

    Response 200:
        { reviews: [...], page, pages, total }
    """
    from app.models.user import UserRole

    article_id = request.args.get("article_id")
    outcome    = request.args.get("outcome")

    try:
        page  = int(request.args.get("page", 1))
        limit = int(request.args.get("limit", 20))
    except (ValueError, TypeError):
        page, limit = 1, 20

    try:
        result = FeedbackService.list_editorial_reviews(
            article_id=article_id,
            outcome=outcome,
            page=page,
            limit=limit,
        )
        return jsonify(result), 200
    except ValidationError as exc:
        return jsonify({"message": str(exc)}), 400


@feedback_bp.route("/reviews/<uuid:review_id>", methods=["GET"])
@jwt_required()
def get_editorial_review(review_id):
    """
    Fetch a single editorial review by its UUID.

    Permissions: admin or the editor whose article was reviewed.

    Response 200:
        { ArticleReview.to_dict() }
    """
    try:
        result = FeedbackService.get_editorial_review(str(review_id))
        return jsonify(result), 200
    except (ValidationError, NotFoundError) as exc:
        return jsonify({"message": str(exc)}), exc.status_code


@feedback_bp.route("/articles/<uuid:article_id>/reviews", methods=["GET"])
@jwt_required()
def get_article_reviews(article_id):
    """
    Return all editorial reviews for a specific article.

    Permissions: admin, or the editor who authored the article.

    Response 200:
        { article_id: ..., reviews: [ ArticleReview.to_dict(), ... ] }
    """
    from app.models.article import Article
    from app.models.user import UserRole

    try:
        import uuid as _uuid
        uid = _uuid.UUID(str(article_id))
    except (ValueError, AttributeError):
        return jsonify({"message": "Invalid article_id."}), 400

    # Permission: editor must own the article
    if current_user.role == UserRole.EDITOR:
        article = Article.query.get(uid)
        if not article:
            return jsonify({"message": "Article not found."}), 404
        if str(article.author_id) != str(current_user.id):
            return jsonify({"message": "You do not own this article."}), 403

    try:
        reviews = FeedbackService.get_reviews_for_article(str(article_id))
        return jsonify({"article_id": str(article_id), "reviews": reviews}), 200
    except (ValidationError, NotFoundError) as exc:
        return jsonify({"message": str(exc)}), exc.status_code
