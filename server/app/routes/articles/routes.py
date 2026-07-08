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
        change_summary=data.get("change_summary"),
    )
    return jsonify(result), 200


@articles_bp.route("", methods=["GET"])
@jwt_required()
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

    result = ArticleService.list_articles(
        current_user=current_user,
        status=status,
        article_type=article_type,
        q=q,
        page=page,
        limit=limit,
    )
    return jsonify(result), 200


@articles_bp.route("/<string:slug>", methods=["GET"])
@jwt_required()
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
    """Submit article for admin review – Module 6 (Workflow Approval)."""
    return jsonify({"message": "Not implemented yet"}), 501


@articles_bp.route("/<uuid:article_id>/approve", methods=["POST"])
@jwt_required()
def approve_article(article_id):
    """Approve and publish article – Module 6 (Workflow Approval)."""
    return jsonify({"message": "Not implemented yet"}), 501


@articles_bp.route("/<uuid:article_id>/reject", methods=["POST"])
@jwt_required()
def reject_article(article_id):
    """Reject article with feedback – Module 6 (Workflow Approval)."""
    return jsonify({"message": "Not implemented yet"}), 501


@articles_bp.route("/<uuid:article_id>/archive", methods=["POST"])
@jwt_required()
def archive_article(article_id):
    """Archive article – Module 6 (Workflow Approval)."""
    return jsonify({"message": "Not implemented yet"}), 501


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
@jwt_required()
def get_media(media_id):
    """
    Serve the binary file for a media asset OR return its metadata.

    Query parameter:
        ?meta=1   – Return JSON metadata instead of the binary file.

    Access rules (mirrors article visibility):
        Admin  → any asset, any status.
        Editor → assets on own articles (any status) OR any published article.
        Viewer → assets on published articles only.
        Unattached assets (no article_id) → uploader or admin only.

    Binary response:  the raw file with correct Content-Type header.
    Metadata response: { id, article_id, file_name, mime_type, url, ... }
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
