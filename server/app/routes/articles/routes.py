"""
routes/articles/routes.py
─────────────────────────
Article management endpoints.  Routes are thin HTTP adapters:
  - Parse & validate request parameters
  - Delegate all business logic to ArticleService / MediaService
  - Return JSON responses

Endpoints
---------
POST   /api/v1/articles                     – Create article (editor, admin)
PATCH  /api/v1/articles/<id>                – Update article (owner or admin)
GET    /api/v1/articles                     – List articles  (authenticated)
GET    /api/v1/articles/<slug>              – Get single article (role-filtered)
GET    /api/v1/articles/<id>/versions       – Version history (owner or admin)

POST   /api/v1/articles/media/upload        – Upload media  (editor, admin)
GET    /api/v1/articles/media/<id>          – Serve / get media metadata
DELETE /api/v1/articles/media/<id>          – Delete media  (owner or admin)
"""

import os
from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required, current_user

from app.services.article_service import ArticleService
from app.services.media_service import MediaService
from app.exceptions import ApiException

articles_bp = Blueprint("articles", __name__)

# ─────────────────────────────────────────────────────────────
# Error handler
# ─────────────────────────────────────────────────────────────

@articles_bp.errorhandler(ApiException)
def handle_api_exception(error: ApiException):
    """Translate custom API exceptions into JSON error responses."""
    response = jsonify(error.to_dict())
    response.status_code = error.status_code
    return response


# ─────────────────────────────────────────────────────────────
# Article CRUD
# ─────────────────────────────────────────────────────────────

@articles_bp.route("", methods=["POST"])
@jwt_required()
def create_article():
    """
    Create a new article draft.

    Permissions: editor, admin
    Request body (JSON):
        title         (str, required)
        content       (str, required) – rich text; embed image URLs directly
        article_type  (str, required) – sop | faq | product | guide
        summary       (str, optional)
    Response: 201 Created
        {"id": ..., "slug": ..., "status": "draft", "version": 1}
    """
    data = request.get_json(silent=True) or {}

    result = ArticleService.create_article(
        title=data.get("title"),
        content=data.get("content"),
        article_type=data.get("article_type"),
        product_id=data.get("product_id"),
        category_id=data.get("category_id"),
        summary=data.get("summary"),
        author=current_user,
    )
    return jsonify(result), 201


@articles_bp.route("/<uuid:article_id>", methods=["PATCH"])
@jwt_required()
def update_article(article_id):
    """
    Update an existing article (auto-snapshots version history).

    Permissions: editor (own article), admin (any)
    Request body (JSON):
        title          (str, optional)
        summary        (str, optional)
        content        (str, optional) – rich text; embed image URLs directly
        change_summary (str, optional) – human-readable change description
    Response: 200 OK
        {"message": "Article updated", "version": <new_version>}
    """
    data = request.get_json(silent=True) or {}

    result = ArticleService.update_article(
        article_id=str(article_id),
        current_user=current_user,
        title=data.get("title"),
        summary=data.get("summary"),
        content=data.get("content"),
        article_type=data.get("article_type"),
        product_id=data.get("product_id"),
        category_id=data.get("category_id"),
        change_summary=data.get("change_summary"),
    )
    return jsonify(result), 200


@articles_bp.route("", methods=["GET"])
@jwt_required(optional=True)
def list_articles():
    """
    List articles with optional filters and keyword search.

    Permissions: all authenticated users
    Query parameters:
        status       – draft | pending_review | published | rejected | archived
        type         – sop | faq | product | guide
        q            – search term (matches title, summary)
        page         – default 1
        limit        – default 20 (max 100)
    Response: 200 OK
        {"articles": [...], "page": 1, "pages": 5, "total": 100}
    """
    status = request.args.get("status")
    article_type = request.args.get("type")
    q = request.args.get("q")

    try:
        page = int(request.args.get("page", 1))
    except (ValueError, TypeError):
        page = 1

    try:
        limit = int(request.args.get("limit", 20))
    except (ValueError, TypeError):
        limit = 20

    mine = request.args.get("mine", "").lower() == "true"

    result = ArticleService.list_articles(
        current_user=current_user,
        status=status,
        article_type=article_type,
        q=q,
        page=page,
        limit=limit,
        mine=mine,
    )
    return jsonify(result), 200


@articles_bp.route("/search", methods=["GET"])
def search_articles_fallback():
    """
    Search endpoint for the frontend Search Bar.
    This simulates the Elasticsearch response format but queries Postgres 
    directly, allowing the UI to display articles currently in the database.
    """
    from app.models.article import Article, ArticleStatus
    from sqlalchemy import or_
    import re
    
    q = request.args.get("q", "").strip()
    article_type = request.args.get("type", "").strip()
    product_id = request.args.get("product_id", "").strip()
    category_id = request.args.get("category_id", "").strip()
    
    if not q and not article_type and not product_id and not category_id:
        return jsonify([]), 200

    query = Article.query.filter(Article.status == ArticleStatus.PUBLISHED)

    if q:
        term = f"%{q}%"
        query = query.filter(
            or_(
                Article.title.ilike(term),
                Article.summary.ilike(term),
                Article.content.ilike(term)
            )
        )
    
    if article_type and article_type in [t.value for t in ArticleType]:
        query = query.filter(Article.article_type == ArticleType(article_type))
        
    if product_id:
        query = query.filter(Article.product_id == product_id)
        
    if category_id:
        query = query.filter(Article.category_id == category_id)
        
    articles = query.limit(10).all()

    results = []
    for a in articles:
        # Simple regex to simulate Elasticsearch highlighting (case-insensitive)
        highlight_title = re.sub(f"({re.escape(q)})", r"<mark>\1</mark>", a.title, flags=re.IGNORECASE)
        highlight_summary = ""
        if a.summary:
            highlight_summary = re.sub(f"({re.escape(q)})", r"<mark>\1</mark>", a.summary, flags=re.IGNORECASE)

        results.append({
            "_id": str(a.id),
            "_source": {
                "article_id": str(a.id),
                "title": a.title,
                "slug": a.slug,
                "summary": a.summary,
                "content": a.content,
                "author_name": a.author.full_name if a.author else "Unknown",
                "article_type": a.article_type.value if hasattr(a.article_type, 'value') else a.article_type,
            },
            "highlight": {
                "title": [highlight_title],
                "summary": [highlight_summary]
            }
        })
        
    return jsonify(results), 200



@articles_bp.route("/<string:slug>", methods=["GET"])
@jwt_required(optional=True)
def get_article(slug):
    """
    Retrieve a single article by its URL slug.

    Access rules:
        admin  → any article
        editor → own articles (any status) + published articles
        viewer → published articles only

    Response: 200 OK – complete article object with media_assets and author info.
    """
    result = ArticleService.get_article(slug=slug, current_user=current_user)
    return jsonify(result), 200


@articles_bp.route("/<uuid:article_id>/versions", methods=["GET"])
@jwt_required()
def get_article_versions(article_id):
    """
    Retrieve the full version history for an article.

    Permissions: article owner or admin.
    Response: 200 OK – list of ArticleVersion dicts in ascending version order.
    """
    result = ArticleService.get_versions(
        article_id=str(article_id),
        current_user=current_user,
    )
    return jsonify({"versions": result}), 200


# ─────────────────────────────────────────────────────────────
# Workflow stubs (not in scope for Module 5 – kept for routing
# consistency with the original blueprint)
# ─────────────────────────────────────────────────────────────

@articles_bp.route("/<uuid:article_id>/submit", methods=["POST"])
@jwt_required()
def submit_article(article_id):
    """
    Submit a DRAFT article for admin review.

    Permissions: editor (own article), admin (any)
    Transitions article status: draft → pending_review

    Response 200:
        {"message": "Article submitted for review", "article_id": ..., "status": "pending_review"}
    """
    from app.models.article import Article, ArticleStatus
    from app.exceptions import ForbiddenError, ValidationError, NotFoundError
    import uuid

    try:
        uid = uuid.UUID(str(article_id))
    except (ValueError, AttributeError):
        return jsonify({"message": "Invalid article ID."}), 400

    from app.models.user import UserRole
    article = Article.query.filter_by(id=uid).first()
    if not article:
        return jsonify({"message": "Article not found."}), 404

    # Permission: editor must own the article
    if current_user.role == UserRole.EDITOR:
        if str(article.author_id) != str(current_user.id):
            return jsonify({"message": "You do not own this article."}), 403

    if article.status.value not in ("draft", "rejected", "changes_requested"):
        return jsonify({
            "message": f"Only draft, rejected, or changes_requested articles can be submitted. Current: {article.status.value}"
        }), 422

    from app.extensions import db
    article.status = ArticleStatus.PENDING_REVIEW
    db.session.commit()

    return jsonify({
        "message":    "Article submitted for review",
        "article_id": str(article.id),
        "status":     article.status.value,
    }), 200


@articles_bp.route("/<uuid:article_id>/approve", methods=["POST"])
@jwt_required()
def approve_article(article_id):
    """
    Approve and publish an article through the full embedding pipeline.

    Permissions: admin only

    Publish pipeline:
        pending_review → regenerate_chunks → generate_embeddings → published

    If the embedding pipeline fails the article is NOT published.

    Response 200:
        {"message": "Article published", "article_id": ..., "chunks_embedded": N}
    Response 502:
        {"message": "Embedding pipeline failed; article NOT published.", ...}
    """
    try:
        result = ArticleService.publish_article(
            article_id=str(article_id),
            reviewer=current_user,
        )
        return jsonify(result), 200
    except RuntimeError as exc:
        return jsonify({"message": str(exc)}), 502


@articles_bp.route("/<uuid:article_id>/reject", methods=["POST"])
@jwt_required()
def reject_article(article_id):
    """
    Reject an article that is pending review.

    Permissions: admin only
    Request body (JSON):
        rejection_note  (str, optional) – feedback for the editor

    Response 200:
        {"message": "Article rejected", "article_id": ..., "status": "rejected"}
    """
    from app.models.article import Article, ArticleStatus
    from app.models.user import UserRole
    from app.extensions import db
    import uuid

    if current_user.role != UserRole.ADMIN:
        return jsonify({"message": "Only admins can reject articles."}), 403

    try:
        uid = uuid.UUID(str(article_id))
    except (ValueError, AttributeError):
        return jsonify({"message": "Invalid article ID."}), 400

    article = Article.query.filter_by(id=uid).first()
    if not article:
        return jsonify({"message": "Article not found."}), 404

    if article.status != ArticleStatus.PENDING_REVIEW:
        return jsonify({
            "message": f"Only pending_review articles can be rejected. Current: {article.status.value}"
        }), 422

    data = request.get_json(silent=True) or {}
    article.status         = ArticleStatus.REJECTED
    article.rejection_note = data.get("rejection_note")
    db.session.commit()

    return jsonify({
        "message":        "Article rejected",
        "article_id":     str(article.id),
        "status":         article.status.value,
        "rejection_note": article.rejection_note,
    }), 200


@articles_bp.route("/<uuid:article_id>/request_changes", methods=["POST"])
@jwt_required()
def request_changes_article(article_id):
    """
    Request changes for an article that is pending review.

    Permissions: admin only
    Request body (JSON):
        review_note (str) – feedback for the editor

    Response 200:
        {"message": "Changes requested", "article_id": ..., "status": "changes_requested"}
    """
    from app.models.article import Article, ArticleStatus
    from app.models.user import UserRole
    from app.extensions import db
    import uuid

    if current_user.role != UserRole.ADMIN:
        return jsonify({"message": "Only admins can request changes."}), 403

    try:
        uid = uuid.UUID(str(article_id))
    except (ValueError, AttributeError):
        return jsonify({"message": "Invalid article ID."}), 400

    article = Article.query.filter_by(id=uid).first()
    if not article:
        return jsonify({"message": "Article not found."}), 404

    if article.status != ArticleStatus.PENDING_REVIEW:
        return jsonify({
            "message": f"Only pending_review articles can have changes requested. Current: {article.status.value}"
        }), 422

    data = request.get_json(silent=True) or {}
    article.status = ArticleStatus.CHANGES_REQUESTED
    article.rejection_note = data.get("review_note")
    db.session.commit()

    return jsonify({
        "message":        "Changes requested",
        "article_id":     str(article.id),
        "status":         article.status.value,
        "review_note":    article.rejection_note,
    }), 200


@articles_bp.route("/<uuid:article_id>/archive", methods=["POST"])
@jwt_required()
def archive_article(article_id):
    """
    Archive a published article.

    Permissions: admin only
    Response 200:
        {"message": "Article archived", "article_id": ..., "status": "archived"}
    """
    from app.models.article import Article, ArticleStatus
    from app.models.user import UserRole
    from app.extensions import db
    import uuid

    if current_user.role != UserRole.ADMIN:
        return jsonify({"message": "Only admins can archive articles."}), 403

    try:
        uid = uuid.UUID(str(article_id))
    except (ValueError, AttributeError):
        return jsonify({"message": "Invalid article ID."}), 400

    article = Article.query.filter_by(id=uid).first()
    if not article:
        return jsonify({"message": "Article not found."}), 404

    if article.status != ArticleStatus.PUBLISHED:
        return jsonify({
            "message": f"Only published articles can be archived. Current: {article.status.value}"
        }), 422

    article.status = ArticleStatus.ARCHIVED
    db.session.commit()

    return jsonify({
        "message":    "Article archived",
        "article_id": str(article.id),
        "status":     article.status.value,
    }), 200



# ─────────────────────────────────────────────────────────────
# Media Endpoints
# ─────────────────────────────────────────────────────────────

@articles_bp.route("/media/upload", methods=["POST"])
@jwt_required()
def upload_media():
    """
    Upload a media file (multipart/form-data).

    Permissions: editor, admin
    Form fields:
        file      (required) – the binary file
        alt_text  (optional) – accessibility / caption text
    Allowed types: png, jpg, jpeg, gif, webp, pdf   |   Max size: 20 MB

    Response: 201 Created
    {
        "id":             "<uuid>",
        "url":            "http://host/api/v1/articles/media/<uuid>",
        "embed_markdown": "![alt](http://host/api/v1/articles/media/<uuid>)",
        "file_name":      "3f2a8c1b-patients-tab.png",
        "original_name":  "patients-tab.png",
        "mime_type":      "image/png",
        "is_image":       true,
        "file_size":      48210,
        "alt_text":       "Patients tab screenshot"
    }

    Inline Embedding Usage
    ──────────────────────
    1. Upload each image using this endpoint.
    2. The rich-text editor embeds the returned URL inline in the content.
    3. When the article is saved (POST /articles or PATCH /articles/<id>),
       the server scans the content and automatically links each image to
       the article – no extra step needed.
    """
    file = request.files.get("file")
    alt_text = request.form.get("alt_text")

    result = MediaService.upload_media(
        file=file,
        current_user=current_user,
        alt_text=alt_text,
    )
    return jsonify(result), 201



@articles_bp.route("/media/<uuid:media_id>", methods=["GET"])
@jwt_required(optional=True)
def get_media(media_id):
    """
    Serve the binary file for a media asset OR return its metadata.

    Query parameter:
        ?meta=1   – Return JSON metadata instead of the binary file.

    Access rules (mirrors article visibility):
        If authenticated as Admin/Editor/Owner, they can view drafts/unlinked.
        If unauthenticated or Viewer, they can only view assets attached to PUBLISHED articles.
        (Note: the unguessability of UUIDv4s acts as a capability URL for unlinked assets).
    """
    if request.args.get("meta"):
        result = MediaService.get_media_metadata(
            media_id=str(media_id),
            current_user=current_user,
        )
        return jsonify(result), 200

    abs_path = MediaService.get_media_file_path(
        media_id=str(media_id),
        current_user=current_user,
    )
    return send_file(abs_path), 200


@articles_bp.route("/media/<uuid:media_id>", methods=["DELETE"])
@jwt_required()
def delete_media(media_id):
    """
    Delete a media asset record and its file from storage.

    Permissions: editor (own asset), admin (any asset)
    Response: 200 OK
        {"message": "Media asset deleted successfully."}
    """
    result = MediaService.delete_media(
        media_id=str(media_id),
        current_user=current_user,
    )
    return jsonify(result), 200
