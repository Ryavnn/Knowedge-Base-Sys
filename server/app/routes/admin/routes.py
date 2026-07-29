from flask import Blueprint, jsonify, request

from app.middleware.jwt_required import admin_required
from app.services.auth_service import AuthService
from app.exceptions import ValidationError, NotFoundError

admin_bp = Blueprint("admin", __name__)


# ─── User Management ────────────────────────────────────────────────────────

@admin_bp.route("/users", methods=["GET"])
@admin_required
def list_users():
    """List all users (admin only)."""
    users = AuthService.list_users()
    return jsonify(users), 200


@admin_bp.route("/users", methods=["POST"])
@admin_required
def create_editor_account():
    """
    Create a new Editor account (admin only).

    Expected JSON body:
        {
            "full_name": "Jane Doe",
            "email": "jane@example.com",
            "password": "securepass"
        }
    """
    data = request.get_json(silent=True) or {}

    full_name = data.get("full_name", "").strip()
    email = data.get("email", "").strip()
    password = data.get("password", "")

    try:
        user = AuthService.create_editor(
            full_name=full_name,
            email=email,
            password=password,
        )
        return jsonify(user), 201
    except ValidationError as e:
        return jsonify({"message": str(e)}), 400


@admin_bp.route("/users/<uuid:id>", methods=["PATCH"])
@admin_required
def toggle_user_active(id):
    """
    Toggle the active/inactive status of a user (admin only).

    Returns the updated user object.
    """
    try:
        user = AuthService.toggle_user_active(str(id))
        return jsonify(user), 200
    except NotFoundError as e:
        return jsonify({"message": str(e)}), 404
    except ValidationError as e:
        return jsonify({"message": str(e)}), 400


@admin_bp.route("/sessions/<uuid:user_id>/revoke", methods=["POST"])
@admin_required
def revoke_user_sessions(user_id):
    """Force-logout a user by revoking all their active sessions (admin only)."""
    from app.models.session import Session
    from app.extensions import db

    sessions = Session.query.filter_by(user_id=user_id, is_revoked=False).all()
    count = 0
    for s in sessions:
        s.is_revoked = True
        count += 1
    db.session.commit()

    return jsonify({"message": f"{count} session(s) revoked."}), 200


# ─── API Keys (not yet implemented) ─────────────────────────────────────────

@admin_bp.route("/api-keys", methods=["GET"])
@admin_required
def list_api_keys():
    """List all widget API keys."""
    return jsonify({"message": "Not implemented yet"}), 501


@admin_bp.route("/api-keys", methods=["POST"])
@admin_required
def create_api_key():
    """Create new API key for a widget system."""
    return jsonify({"message": "Not implemented yet"}), 501


@admin_bp.route("/api-keys/<uuid:id>", methods=["DELETE"])
@admin_required
def deactivate_api_key(id):
    """Deactivate API key."""
    return jsonify({"message": "Not implemented yet"}), 501


# ─── Metrics ───────────────────────────────────────────────────────────────

@admin_bp.route("/metrics/overview", methods=["GET"])
@admin_required
def metrics_overview():
    """
    System-wide dashboard overview metrics.

    Returns counts for articles (by status), users, editors,
    viewer feedback stats (total, avg rating, helpful %), stale
    article count, and editorial review count.

    Response 200:
        {
          total_articles, published, pending_review, drafts,
          rejected, archived, total_users, total_editors,
          total_feedback, avg_rating, helpful_pct,
          stale_articles, editorial_reviews
        }
    """
    from app.services.metrics_service import MetricsService
    data = MetricsService.get_overview()
    return jsonify(data), 200


@admin_bp.route("/metrics/activity", methods=["GET"])
@admin_required
def metrics_activity():
    """
    Article pipeline activity over time (monthly buckets).

    Query params:
        months  – number of past months to include (default 6, max 24)

    Response 200:
        [ { month: "YYYY-MM", published: N, pending: N, drafts: N }, ... ]
    """
    from app.services.metrics_service import MetricsService
    try:
        months = int(request.args.get("months", 6))
    except (ValueError, TypeError):
        months = 6
    data = MetricsService.get_activity_over_time(months=months)
    return jsonify(data), 200


@admin_bp.route("/metrics/content-health", methods=["GET"])
@admin_required
def metrics_content_health():
    """
    Content health distribution (status breakdown + stale count).

    Response 200:
        { total, distribution: [ { status, count, percentage } ], stale_articles }
    """
    from app.services.metrics_service import MetricsService
    data = MetricsService.get_content_health()
    return jsonify(data), 200


@admin_bp.route("/metrics/feedback", methods=["GET"])
@admin_required
def metrics_feedback():
    """
    Aggregated viewer feedback and editorial review statistics.

    Response 200:
        {
          total_feedback, helpful_count, unhelpful_count, helpful_pct,
          avg_rating, rating_distribution,
          editorial_reviews, approval_count, rejection_count, changes_requested,
          top_rated_articles: [ { article_id, title, avg_rating, feedback_count } ],
          recent_feedback: [ ... ]
        }
    """
    from app.services.metrics_service import MetricsService
    data = MetricsService.get_feedback_metrics()
    return jsonify(data), 200


@admin_bp.route("/metrics/stale", methods=["GET"])
@admin_required
def metrics_stale():
    """
    List all published articles past their 180-day review deadline.

    Query params:
        days  – override stale threshold (default 180)

    Response 200:
        { threshold_days, total, articles: [ { id, title, slug, days_since_review, ... } ] }
    """
    from app.services.metrics_service import MetricsService
    try:
        days = int(request.args.get("days", 180))
    except (ValueError, TypeError):
        days = 180
    data = MetricsService.get_stale_articles(threshold_days=days)
    return jsonify(data), 200


@admin_bp.route("/metrics/editors", methods=["GET"])
@admin_required
def metrics_editors():
    """
    Return performance metrics for all editors (leaderboard view).

    Response 200:
        [ { editor_id, full_name, total_articles, published_count,
            total_feedback, helpful_pct, avg_rating }, ... ]
    """
    from app.services.metrics_service import MetricsService
    data = MetricsService.get_all_editor_metrics()
    return jsonify(data), 200


@admin_bp.route("/metrics/editors/<uuid:editor_id>", methods=["GET"])
@admin_required
def metrics_editor_detail(editor_id):
    """
    Return detailed performance metrics for a specific editor.

    Response 200:
        { editor, total_articles, article_counts, total_feedback,
          helpful_pct, avg_rating, recent_reviews, published_articles }
    """
    from app.services.metrics_service import MetricsService
    from app.exceptions import ValidationError, NotFoundError
    try:
        data = MetricsService.get_editor_metrics(str(editor_id))
        return jsonify(data), 200
    except NotFoundError as exc:
        return jsonify({"message": str(exc)}), 404
    except ValidationError as exc:
        return jsonify({"message": str(exc)}), 400


# ─── Embedding Index Control (Module 13) ───────────────────────────────────

@admin_bp.route("/indexing/stats", methods=["GET"])
@admin_required
def indexing_stats():
    """Get system-wide chunk indexing coverage and status counts."""
    from app.services.indexing_service import IndexingService
    stats = IndexingService.get_indexing_stats()
    return jsonify(stats), 200


@admin_bp.route("/indexing/stale", methods=["GET"])
@admin_required
def indexing_stale_articles():
    """List published articles with unindexed or failed chunks."""
    from app.services.indexing_service import IndexingService
    stale_list = IndexingService.get_stale_articles()
    return jsonify(stale_list), 200


@admin_bp.route("/indexing/reset", methods=["POST"])
@admin_required
def indexing_reset_failed():
    """
    Reset all failed chunks back to 'pending' state for retry.

    Accepts optional JSON body parameter:
        "article_id": UUID string (optional, to limit to one article)
    """
    from app.services.indexing_service import IndexingService
    data = request.get_json(silent=True) or {}
    article_id = data.get("article_id")
    count = IndexingService.reset_failed_to_pending(article_id)
    return jsonify({
        "message": f"Successfully reset {count} failed chunk(s) to pending.",
        "reset_count": count
    }), 200


@admin_bp.route("/indexing/reindex-all", methods=["POST"])
@admin_required
def indexing_reindex_all():
    """
    Trigger system-wide reindexing of all published articles.

    Query parameters:
        dry_run: true/false (defaults to false)
        batch_size: integer (defaults to 10)
    """
    from app.services.embedding_service import EmbeddingService
    dry_run = request.args.get("dry_run", "false").lower() == "true"
    batch_size = int(request.args.get("batch_size", "10"))

    result = EmbeddingService.reindex_all_published(batch_size=batch_size, dry_run=dry_run)
    return jsonify(result), 200

