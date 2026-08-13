"""
routes/editor/routes.py
────────────────────────
Editor-specific endpoints.

GET /api/v1/editor/articles  – Editor's own articles with status and stale flags
GET /api/v1/editor/metrics   – Editor's own content performance metrics
"""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, current_user

from app.middleware.jwt_required import editor_required

editor_bp = Blueprint("editor", __name__)


@editor_bp.route("/articles", methods=["GET"])
@jwt_required()
def list_editor_articles():
    """
    Return all articles authored by the currently authenticated editor.

    Also flags each article that is stale (published > 180 days without review).

    Permissions: editor (own articles), admin (any user via ?editor_id=)

    Query params:
        status     – filter by status
        editor_id  – (admin only) view another editor's articles
        page       – default 1
        limit      – default 20

    Response 200:
        { articles: [...], page, pages, total }
    """
    from app.models.article import Article, ArticleStatus
    from app.models.user import UserRole, User
    from datetime import datetime, timezone, timedelta

    STALE_DAYS = 180

    # Determine target editor
    if current_user.role == UserRole.ADMIN:
        editor_id_raw = request.args.get("editor_id")
        if editor_id_raw:
            import uuid as _uuid
            try:
                target_id = _uuid.UUID(editor_id_raw)
            except ValueError:
                return jsonify({"message": "Invalid editor_id."}), 400
        else:
            target_id = current_user.id
    else:
        # Editors see only their own articles
        target_id = current_user.id

    try:
        page  = int(request.args.get("page", 1))
        limit = min(int(request.args.get("limit", 20)), 100)
    except (ValueError, TypeError):
        page, limit = 1, 20

    query = Article.query.filter_by(author_id=target_id)

    status_filter = request.args.get("status")
    if status_filter:
        try:
            query = query.filter(Article.status == ArticleStatus(status_filter))
        except ValueError:
            return jsonify({"message": f"Invalid status: {status_filter}"}), 400

    query = query.order_by(Article.updated_at.desc())
    pagination = query.paginate(page=page, per_page=limit, error_out=False)

    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=STALE_DAYS)
    results = []
    for a in pagination.items:
        d = a.to_dict()
        # Flag stale: published but not reviewed recently
        is_stale = False
        if a.status == ArticleStatus.PUBLISHED:
            if a.last_reviewed_at is None:
                is_stale = True
            else:
                lra = a.last_reviewed_at
                if lra.tzinfo is None:
                    lra = lra.replace(tzinfo=timezone.utc)
                is_stale = lra < cutoff
        d["is_stale"] = is_stale
        results.append(d)

    return jsonify({
        "articles": results,
        "page":     pagination.page,
        "pages":    pagination.pages,
        "total":    pagination.total,
    }), 200


@editor_bp.route("/metrics", methods=["GET"])
@jwt_required()
def get_editor_metrics():
    """
    Return content performance metrics for the authenticated editor.

    Permissions: editor (own metrics), admin (any editor via ?editor_id=)

    Query params:
        editor_id – (admin only) fetch metrics for another editor

    Response 200:
        {
          editor: { id, full_name, email, role },
          total_articles, article_counts,
          total_feedback, helpful_count, unhelpful_count,
          helpful_pct, avg_rating,
          recent_reviews: [...],
          published_articles: [...]
        }
    """
    from app.services.metrics_service import MetricsService
    from app.models.user import UserRole
    from app.exceptions import ValidationError, NotFoundError

    if current_user.role == UserRole.ADMIN:
        editor_id_raw = request.args.get("editor_id")
        target_id = editor_id_raw if editor_id_raw else str(current_user.id)
    else:
        target_id = str(current_user.id)

    try:
        data = MetricsService.get_editor_metrics(target_id)
        return jsonify(data), 200
    except NotFoundError as exc:
        return jsonify({"message": str(exc)}), 404
    except ValidationError as exc:
        return jsonify({"message": str(exc)}), 400


@editor_bp.route("/dashboard", methods=["GET"])
@jwt_required()
def get_editor_dashboard():
    """
    Return consolidated dashboard data for the authenticated editor.

    Combines metrics, action items, content pipeline, activity feed,
    and publishing trends into a single response to avoid multiple
    round-trips from the frontend.

    Permissions: editor (own dashboard), admin (any editor via ?editor_id=)

    Query params:
        editor_id – (admin only) fetch dashboard for another editor

    Response 200:
        {
          editor: { id, full_name, email, role },
          metrics: { total_articles, published, pending_review, ... },
          feedback: { total_feedback, helpful_count, helpful_pct, avg_rating },
          action_items: [ { id, title, status, priority, ... } ],
          pipeline: [ { status, count } ],
          recent_activity: [ { type, article_title, timestamp, detail } ],
          publishing_trend: [ { month, published, submitted } ],
        }
    """
    from app.services.metrics_service import MetricsService
    from app.models.user import UserRole
    from app.exceptions import ValidationError, NotFoundError

    if current_user.role == UserRole.ADMIN:
        editor_id_raw = request.args.get("editor_id")
        target_id = editor_id_raw if editor_id_raw else str(current_user.id)
    else:
        target_id = str(current_user.id)

    try:
        data = MetricsService.get_editor_dashboard(target_id)
        return jsonify(data), 200
    except NotFoundError as exc:
        return jsonify({"message": str(exc)}), 404
    except ValidationError as exc:
        return jsonify({"message": str(exc)}), 400

