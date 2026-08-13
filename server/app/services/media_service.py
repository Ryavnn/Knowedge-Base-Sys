import logging
import os
import uuid
from typing import Optional

from flask import current_app, request
from werkzeug.datastructures import FileStorage

from app.extensions import db
from app.models.media_asset import MediaAsset, FileType, resolve_file_type
from app.models.user import User, UserRole
from app.exceptions import (
    ValidationError,
    ForbiddenError,
    NotFoundError,
)

logger = logging.getLogger(__name__)

# ─────────────────────────────────────────────────────────────
# Constants
# ─────────────────────────────────────────────────────────────

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB

ALLOWED_EXTENSIONS: set[str] = {"png", "jpg", "jpeg", "gif", "webp", "pdf"}

ALLOWED_MIME_TYPES: set[str] = {
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/webp",
    "application/pdf",
}

# Maps extension → subdirectory under uploads/articles/
_EXT_TO_SUBDIR: dict[str, str] = {
    "png": "images",
    "jpg": "images",
    "jpeg": "images",
    "webp": "images",
    "gif": "gifs",
    "pdf": "attachments",
    "mp4": "videos",
    "webm": "videos",
}

# MIME types that can be rendered inline as an <img> tag
IMAGE_MIME_TYPES: set[str] = {"image/png", "image/jpeg", "image/gif", "image/webp"}


# ─────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────

def _get_uploads_base() -> str:
    """Return the absolute path to the uploads/ root directory."""
    return current_app.config.get(
        "UPLOAD_FOLDER",
        os.path.join(os.path.dirname(current_app.root_path), "uploads"),
    )


def _ensure_dir(path: str) -> None:
    """Create directory tree if it does not already exist."""
    os.makedirs(path, exist_ok=True)


def _safe_extension(filename: str) -> str:
    """Extract the lower-cased extension from a filename."""
    _, ext = os.path.splitext(filename)
    return ext.lstrip(".").lower()


def _build_storage_path(subdir: str, stored_name: str) -> str:
    """
    Return the relative path under uploads/ where the file will be stored.
    Example: articles/images/2b51f89f-patient-registration-screen-1.png
    """
    return os.path.join("articles", subdir, stored_name)


def _build_serve_url(asset_id: str) -> str:
    """
    Build the absolute URL used to serve the media file.

    Uses the actual request host so the URL is correct in all environments.
    """
    try:
        host = request.host_url.rstrip("/")
    except RuntimeError:
        host = "http://localhost:5000"

    return f"{host}/api/v1/articles/media/{asset_id}"


def _assert_editor_or_admin(user: User) -> None:
    if user.role not in (UserRole.EDITOR, UserRole.ADMIN):
        raise ForbiddenError("Only editors and admins can manage media assets.")


def _can_user_access_article(asset: MediaAsset, current_user: User) -> bool:
    """
    Return True if current_user is allowed to access the article this
    asset belongs to (mirrors ArticleService visibility rules).
    """
    if current_user.role == UserRole.ADMIN:
        return True

    from app.models.article import Article, ArticleStatus

    article = Article.query.filter_by(id=asset.article_id).first()
    if not article:
        return False

    if current_user.role == UserRole.EDITOR:
        return (
            str(article.author_id) == str(current_user.id)
            or article.status == ArticleStatus.PUBLISHED
        )

    # Viewer
    return article.status == ArticleStatus.PUBLISHED


# ─────────────────────────────────────────────────────────────
# MediaService
# ─────────────────────────────────────────────────────────────

class MediaService:
    """
    Handles upload, retrieval, and deletion of media assets.

    Inline Embedding Workflow
    ─────────────────────────
    1. While writing an article, the editor uploads each image via
       POST /articles/media/upload.
    2. The response contains:
           id           – UUID of the MediaAsset record
           url          – absolute URL to serve the file
           embed_markdown – ready-to-paste Markdown/HTML snippet
    3. The rich-text editor embeds the URL inline in the article content.
    4. When the article is saved (POST /articles or PATCH /articles/<id>),
       ArticleService scans the content for embedded media URLs and sets
       article_id on the matching MediaAsset rows, linking them properly.

    Binary files are never stored in PostgreSQL; only metadata is persisted.
    """

    # ── Upload ──────────────────────────────────────────────

    @staticmethod
    def upload_media(
        file: FileStorage,
        current_user: User,
        alt_text: Optional[str] = None,
    ) -> dict:
        """
        Validate and persist an uploaded file.

        Steps:
          1. Validate extension, MIME type, and file size.
          2. Generate a UUID-prefixed unique filename.
          3. Write the binary to uploads/articles/<subdir>/.
          4. Persist a MediaAsset metadata record (article_id is NULL until
             the article is saved and the content is scanned).
          5. Return a dict with the URL the editor embeds in the content.
        """
        _assert_editor_or_admin(current_user)

        if not file or not file.filename:
            raise ValidationError("No file was provided.")

        original_name = file.filename
        ext = _safe_extension(original_name)

        if ext not in ALLOWED_EXTENSIONS:
            raise ValidationError(
                f"File type '.{ext}' is not allowed. "
                f"Allowed types: {sorted(ALLOWED_EXTENSIONS)}"
            )

        # Read once – stream can only be consumed once
        file_bytes = file.read()
        file_size = len(file_bytes)
        if file_size > MAX_FILE_SIZE:
            raise ValidationError(
                f"File size {file_size / (1024*1024):.1f} MB exceeds the 20 MB maximum."
            )
        if file_size == 0:
            raise ValidationError("Uploaded file is empty.")

        # Determine MIME type – prefer browser-sent value, fall back to extension map
        mime_type = file.mimetype or ""
        if not mime_type or mime_type == "application/octet-stream":
            _ext_mime_map = {
                "png": "image/png",
                "jpg": "image/jpeg",
                "jpeg": "image/jpeg",
                "gif": "image/gif",
                "webp": "image/webp",
                "pdf": "application/pdf",
            }
            mime_type = _ext_mime_map.get(ext, "application/octet-stream")

        if mime_type not in ALLOWED_MIME_TYPES:
            raise ValidationError(f"MIME type '{mime_type}' is not permitted.")

        file_type = resolve_file_type(mime_type)
        subdir = _EXT_TO_SUBDIR.get(ext, "attachments")

        # Unique stored filename: <8-char-uuid>-<original_name>
        uid_prefix = str(uuid.uuid4()).split("-")[0]
        stored_name = f"{uid_prefix}-{original_name}"

        import cloudinary.uploader
        try:
            upload_result = cloudinary.uploader.upload(
                file_bytes,
                folder=f"knowledge_base/articles/{subdir}",
                resource_type="auto"
            )
            public_id = upload_result.get("public_id")
            secure_url = upload_result.get("secure_url")
        except Exception as e:
            logger.error("Cloudinary upload failed: %s", str(e))
            raise ValidationError(f"Failed to upload media to Cloudinary: {str(e)}")

        logger.info("File uploaded to Cloudinary: %s (%d bytes)", public_id, file_size)

        resolved_alt = alt_text.strip() if alt_text else original_name

        asset = MediaAsset(
            article_id=None,          # Linked later when article is saved
            uploaded_by=current_user.id,
            file_name=stored_name,
            original_name=original_name,
            file_type=file_type,
            mime_type=mime_type,
            file_size=file_size,
            storage_path=public_id,
            cloudinary_url=secure_url,
            alt_text=resolved_alt,
        )

        try:
            db.session.add(asset)
            db.session.commit()
            logger.info("MediaAsset created: id=%s by=%s", asset.id, current_user.email)
        except Exception as exc:
            db.session.rollback()
            try:
                cloudinary.uploader.destroy(public_id)
            except:
                pass
            logger.error("Failed to persist MediaAsset: %s", exc)
            raise

        serve_url = _build_serve_url(str(asset.id))
        is_image = mime_type in IMAGE_MIME_TYPES

        # Build the Markdown snippet the editor pastes into article content
        if is_image:
            embed_markdown = f"![{resolved_alt}]({serve_url})"
        else:
            embed_markdown = f"[{resolved_alt}]({serve_url})"

        return {
            "id": str(asset.id),
            "url": serve_url,
            "embed_markdown": embed_markdown,
            "file_name": asset.file_name,
            "original_name": original_name,
            "mime_type": mime_type,
            "is_image": is_image,
            "file_size": file_size,
            "alt_text": resolved_alt,
        }

    # ── Link assets to article (called by ArticleService) ───

    @staticmethod
    def link_assets_from_content(article_id: uuid.UUID, content: str, uploader_id: uuid.UUID) -> None:
        """
        Scan article content for embedded media URLs and set article_id on
        the matching MediaAsset rows that belong to uploader_id and are
        currently unlinked (article_id IS NULL).

        Called internally by ArticleService after saving an article.
        The caller is responsible for committing the session.
        """
        import re

        # Match any UUID in our media serve URL pattern
        pattern = re.compile(
            r"/api/v1/articles/media/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})",
            re.IGNORECASE,
        )
        found_ids = pattern.findall(content)
        if not found_ids:
            return

        for raw_id in set(found_ids):
            try:
                uid = uuid.UUID(raw_id)
            except ValueError:
                continue

            asset = MediaAsset.query.filter_by(id=uid, article_id=None).first()
            if not asset:
                # Already linked or doesn't exist – skip silently
                continue

            # Only link assets the current user uploaded (or admin path handled by caller)
            if str(asset.uploaded_by) != str(uploader_id):
                logger.warning(
                    "Skipping media asset %s: uploaded_by mismatch (expected %s, got %s)",
                    uid, uploader_id, asset.uploaded_by
                )
                continue

            asset.article_id = article_id
            db.session.add(asset)
            logger.info("Linked MediaAsset %s → article %s", uid, article_id)

    # ── Cleanup orphans (background job) ────────────────────

    @staticmethod
    def cleanup_orphaned_media() -> dict:
        """
        Delete MediaAsset records (and their files) where article_id is still
        NULL after 24 hours – meaning they were uploaded but never embedded in
        a saved article (e.g. editor started writing but abandoned the draft).
        """
        from datetime import datetime, timezone, timedelta

        threshold = datetime.now(timezone.utc) - timedelta(hours=24)
        orphans = MediaAsset.query.filter(
            MediaAsset.article_id.is_(None),
            MediaAsset.created_at < threshold,
        ).all()

        deleted_count = 0
        import cloudinary.uploader

        for asset in orphans:
            public_id = asset.storage_path
            try:
                db.session.delete(asset)
                db.session.commit()
                
                try:
                    cloudinary.uploader.destroy(public_id)
                    logger.info("Orphan cleanup: deleted file %s from Cloudinary", public_id)
                except Exception as e:
                    logger.warning("Orphan cleanup: failed to delete from Cloudinary %s: %s", public_id, str(e))
                    
                deleted_count += 1
            except Exception as exc:
                db.session.rollback()
                logger.error("Orphan cleanup failed for asset %s: %s", asset.id, exc)

        return {"message": f"Cleaned up {deleted_count} orphaned media assets."}

    @staticmethod
    def get_media_url(media_id: str, current_user: Optional[User]) -> str:
        """
        Return the Cloudinary URL of the stored file so the
        route can redirect to it.

        Access rules:
          Admin  → any asset.
          Editor → assets on their own articles (any status)
                   OR assets on any published article.
                   OR their own unlinked uploads.
          Viewer/Unauthenticated → assets on published articles OR unlinked assets (capability URL).
        """
        asset = MediaService._get_asset_by_id(media_id)

        if current_user and current_user.role == UserRole.ADMIN:
            pass  # Full access

        elif asset.article_id is None:
            # Unlinked asset – UUID is unguessable so it's functionally private,
            # but we allow the uploader to see it if authenticated.
            # If unauthenticated (e.g. <img> tag in TipTap before save), we must allow it.
            pass

        else:
            # Linked asset
            if not current_user:
                # Unauthenticated viewers can only see published articles
                from app.models.article import Article, ArticleStatus
                article = Article.query.filter_by(id=asset.article_id).first()
                if not article or article.status != ArticleStatus.PUBLISHED:
                    raise ForbiddenError("You do not have permission to access this media asset.")
            elif not _can_user_access_article(asset, current_user):
                raise ForbiddenError(
                    "You do not have permission to access this media asset."
                )

        if not asset.cloudinary_url:
            raise NotFoundError("Cloudinary URL not found for asset.")
        return asset.cloudinary_url

    @staticmethod
    def get_media_metadata(media_id: str, current_user: Optional[User]) -> dict:
        """Return the metadata dict for a single media asset."""
        asset = MediaService._get_asset_by_id(media_id)

        if current_user and current_user.role == UserRole.ADMIN:
            pass
        elif asset.article_id is None:
            pass
        else:
            if not current_user:
                from app.models.article import Article, ArticleStatus
                article = Article.query.filter_by(id=asset.article_id).first()
                if not article or article.status != ArticleStatus.PUBLISHED:
                    raise ForbiddenError("You do not have access to this media asset.")
            elif not _can_user_access_article(asset, current_user):
                raise ForbiddenError("You do not have access to this media asset.")

        return asset.to_dict()

    # ── Delete ──────────────────────────────────────────────

    @staticmethod
    def delete_media(media_id: str, current_user: User) -> dict:
        """
        Delete a media asset record and its file from the filesystem.

        Editors may only delete assets they uploaded.
        Admins may delete any asset.
        """
        _assert_editor_or_admin(current_user)
        asset = MediaService._get_asset_by_id(media_id)

        if current_user.role != UserRole.ADMIN:
            if str(asset.uploaded_by) != str(current_user.id):
                raise ForbiddenError("You do not have permission to delete this asset.")

        public_id = asset.storage_path

        try:
            db.session.delete(asset)
            db.session.commit()
        except Exception as exc:
            db.session.rollback()
            logger.error("Failed to delete MediaAsset %s: %s", media_id, exc)
            raise

        import cloudinary.uploader
        try:
            cloudinary.uploader.destroy(public_id)
            logger.info("Deleted file from Cloudinary: %s", public_id)
        except Exception as e:
            logger.warning(
                "File not found on Cloudinary during delete (record removed): %s", public_id
            )

        return {"message": "Media asset deleted successfully."}

    # ── Private helpers ─────────────────────────────────────

    @staticmethod
    def _get_asset_by_id(media_id: str) -> MediaAsset:
        try:
            uid = uuid.UUID(str(media_id))
        except (ValueError, AttributeError):
            raise ValidationError("Invalid media ID format.")
        asset = MediaAsset.query.filter_by(id=uid).first()
        if not asset:
            raise NotFoundError("Media asset not found.")
        return asset
