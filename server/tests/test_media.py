"""
tests/test_media.py
────────────────────
Integration tests for Media Asset Management (Module 5).

Covers:
  - Successful file upload (editor, admin)
  - Viewer cannot upload
  - Invalid file type rejected
  - Oversized file rejected
  - Get media file (role-filtered)
  - Delete media (owner, admin)
  - Editor cannot delete another editor's asset
  - Attach media to article at upload time
"""

import io
import uuid
import pytest
from app import create_app
from app.extensions import db
from app.models.user import User, UserRole
from app.models.media_asset import MediaAsset


# ─────────────────────────────────────────────────────────────
# Fixtures
# ─────────────────────────────────────────────────────────────

@pytest.fixture(scope="function")
def app():
    application = create_app("testing")
    with application.app_context():
        db.create_all()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def _make_user(role: UserRole, email: str, password: str = "password123") -> User:
    user = User(email=email, full_name=f"{role.value} User", role=role, is_active=True)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return user


def _login(client, email: str, password: str = "password123") -> str:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, f"Login failed: {resp.get_json()}"
    return resp.get_json()["token"]


@pytest.fixture
def editor_token(app, client):
    with app.app_context():
        _make_user(UserRole.EDITOR, "editor@test.com")
    return _login(client, "editor@test.com")


@pytest.fixture
def editor2_token(app, client):
    with app.app_context():
        _make_user(UserRole.EDITOR, "editor2@test.com")
    return _login(client, "editor2@test.com")


@pytest.fixture
def admin_token(app, client):
    with app.app_context():
        _make_user(UserRole.ADMIN, "admin@test.com")
    return _login(client, "admin@test.com")


@pytest.fixture
def viewer_token(app, client):
    with app.app_context():
        _make_user(UserRole.VIEWER, "viewer@test.com")
    return _login(client, "viewer@test.com")


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _make_png_bytes(size: int = 512) -> bytes:
    """Return a minimal 1×1 PNG byte stream."""
    import struct, zlib
    def _chunk(name: bytes, data: bytes) -> bytes:
        c = struct.pack(">I", len(data)) + name + data
        crc = zlib.crc32(name + data) & 0xFFFFFFFF
        return c + struct.pack(">I", crc)

    signature = b"\x89PNG\r\n\x1a\n"
    ihdr_data = struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)
    ihdr = _chunk(b"IHDR", ihdr_data)
    raw = b"\x00\xff\xff\xff"
    idat = _chunk(b"IDAT", zlib.compress(raw))
    iend = _chunk(b"IEND", b"")
    return signature + ihdr + idat + iend


def _upload_file(
    client,
    token: str,
    filename: str = "test-image.png",
    content: bytes = None,
    mime: str = "image/png",
    article_id: str = None,
    upload_session_id: str = None,
) -> object:
    """Helper: POST multipart upload to /api/v1/articles/media/upload."""
    if content is None:
        content = _make_png_bytes()
    data = {
        "file": (io.BytesIO(content), filename, mime),
    }
    if article_id:
        data["article_id"] = article_id
    if upload_session_id:
        data["upload_session_id"] = upload_session_id
    return client.post(
        "/api/v1/articles/media/upload",
        data=data,
        content_type="multipart/form-data",
        headers=_auth(token),
    )


# ─────────────────────────────────────────────────────────────
# UPLOAD
# ─────────────────────────────────────────────────────────────

class TestMediaUpload:

    def test_editor_can_upload_image(self, client, editor_token):
        resp = _upload_file(client, editor_token)
        assert resp.status_code == 201
        data = resp.get_json()
        assert "id" in data
        assert "url" in data
        assert "embed_markdown" in data
        assert "mime_type" in data
        assert data["is_image"] is True
        assert data["mime_type"] == "image/png"

    def test_admin_can_upload_image(self, client, admin_token):
        resp = _upload_file(client, admin_token)
        assert resp.status_code == 201

    def test_viewer_cannot_upload(self, client, viewer_token):
        resp = _upload_file(client, viewer_token)
        assert resp.status_code == 403

    def test_upload_requires_auth(self, client):
        data = {"file": (io.BytesIO(_make_png_bytes()), "test.png", "image/png")}
        resp = client.post(
            "/api/v1/articles/media/upload",
            data=data,
            content_type="multipart/form-data",
        )
        assert resp.status_code == 401

    def test_disallowed_extension_rejected(self, client, editor_token):
        resp = _upload_file(
            client,
            editor_token,
            filename="script.exe",
            content=b"MZ fake exe",
            mime="application/octet-stream",
        )
        assert resp.status_code == 400

    def test_empty_file_rejected(self, client, editor_token):
        resp = _upload_file(client, editor_token, content=b"")
        assert resp.status_code == 400

    def test_oversized_file_rejected(self, client, editor_token):
        """Simulate a file just over the 20 MB limit."""
        big_content = b"A" * (20 * 1024 * 1024 + 1)
        resp = _upload_file(client, editor_token, content=big_content)
        assert resp.status_code == 400

    def test_upload_returns_url_with_media_id(self, client, editor_token):
        resp = _upload_file(client, editor_token)
        data = resp.get_json()
        # url is now absolute
        assert "/api/v1/articles/media/" in data["url"]
        assert data["url"].startswith("http")

    def test_filename_gets_uuid_prefix(self, client, editor_token):
        resp = _upload_file(client, editor_token, filename="patient-screen.png")
        data = resp.get_json()
        assert data["file_name"] != "patient-screen.png"
        assert "patient-screen.png" in data["file_name"]

    def test_embed_markdown_returned_for_image(self, client, editor_token):
        resp = _upload_file(client, editor_token, filename="tab-screenshot.png")
        data = resp.get_json()
        md = data["embed_markdown"]
        # Should be standard Markdown image syntax
        assert md.startswith("![")  # ![alt](...)
        assert data["url"] in md

    def test_embed_markdown_is_link_for_pdf(self, client, editor_token):
        resp = _upload_file(
            client, editor_token,
            filename="document.pdf",
            content=b"%PDF-1.4 fake content",
            mime="application/pdf",
        )
        data = resp.get_json()
        md = data["embed_markdown"]
        # PDFs render as a Markdown link, not an image
        assert not md.startswith("![")  # [text](url)
        assert data["url"] in md
        assert data["is_image"] is False

    def test_pdf_upload_allowed(self, client, editor_token):
        resp = _upload_file(
            client,
            editor_token,
            filename="document.pdf",
            content=b"%PDF-1.4 fake content",
            mime="application/pdf",
        )
        assert resp.status_code == 201

    def test_upload_with_article_id(self, client, editor_token):
        """Upload with a valid article_id should attach the asset."""
        # Create article first
        article_resp = client.post(
            "/api/v1/articles",
            json={"title": "Media Test Article", "content": "Content.", "article_type": "sop"},
            headers=_auth(editor_token),
        )
        article_id = article_resp.get_json()["id"]
        resp = _upload_file(client, editor_token, article_id=article_id)
        assert resp.status_code == 201

    def test_upload_with_alt_text(self, client, editor_token):
        data = {
            "file": (io.BytesIO(_make_png_bytes()), "screen.png", "image/png"),
            "alt_text": "Screenshot of the login screen",
        }
        resp = client.post(
            "/api/v1/articles/media/upload",
            data=data,
            content_type="multipart/form-data",
            headers=_auth(editor_token),
        )
        assert resp.status_code == 201


# ─────────────────────────────────────────────────────────────
# DELETE
# ─────────────────────────────────────────────────────────────

class TestMediaDelete:

    def test_editor_can_delete_own_asset(self, client, editor_token):
        media_id = _upload_file(client, editor_token).get_json()["id"]
        resp = client.delete(
            f"/api/v1/articles/media/{media_id}",
            headers=_auth(editor_token),
        )
        assert resp.status_code == 200
        assert "deleted" in resp.get_json()["message"].lower()

    def test_admin_can_delete_any_asset(self, client, editor_token, admin_token):
        media_id = _upload_file(client, editor_token).get_json()["id"]
        resp = client.delete(
            f"/api/v1/articles/media/{media_id}",
            headers=_auth(admin_token),
        )
        assert resp.status_code == 200

    def test_editor_cannot_delete_others_asset(self, client, editor_token, editor2_token):
        media_id = _upload_file(client, editor_token).get_json()["id"]
        resp = client.delete(
            f"/api/v1/articles/media/{media_id}",
            headers=_auth(editor2_token),
        )
        assert resp.status_code == 403

    def test_viewer_cannot_delete_asset(self, client, editor_token, viewer_token):
        media_id = _upload_file(client, editor_token).get_json()["id"]
        resp = client.delete(
            f"/api/v1/articles/media/{media_id}",
            headers=_auth(viewer_token),
        )
        assert resp.status_code == 403

    def test_delete_nonexistent_returns_404(self, client, admin_token):
        resp = client.delete(
            f"/api/v1/articles/media/{uuid.uuid4()}",
            headers=_auth(admin_token),
        )
        assert resp.status_code == 404

    def test_double_delete_returns_404(self, client, editor_token):
        media_id = _upload_file(client, editor_token).get_json()["id"]
        client.delete(f"/api/v1/articles/media/{media_id}", headers=_auth(editor_token))
        resp = client.delete(f"/api/v1/articles/media/{media_id}", headers=_auth(editor_token))
        assert resp.status_code == 404

    def test_asset_record_removed_after_delete(self, app, client, editor_token):
        media_id = _upload_file(client, editor_token).get_json()["id"]
        client.delete(f"/api/v1/articles/media/{media_id}", headers=_auth(editor_token))
        with app.app_context():
            assert MediaAsset.query.filter_by(id=uuid.UUID(media_id)).first() is None


# ─────────────────────────────────────────────────────────────
# ATTACHMENT & SESSIONS
# ─────────────────────────────────────────────────────────────

class TestMediaAttachment:

    def test_upload_with_session_id_sets_temporary(self, client, editor_token):
        session_id = str(uuid.uuid4())
        resp = _upload_file(client, editor_token, upload_session_id=session_id)
        assert resp.status_code == 201
        data = resp.get_json()
        assert data["attachment_status"] == "temporary"

    def test_explicit_attach_media_success(self, client, editor_token, app):
        from app.models.article import Article, ArticleType, ArticleStatus
        
        # 1. Create an article to attach to
        with app.app_context():
            from app.models.user import User
            user = User.query.filter_by(email="editor@test.com").first()
            article = Article(
                title="Attachment Test",
                slug="attachment-test",
                content="...",
                article_type=ArticleType.SOP,
                status=ArticleStatus.DRAFT,
                author_id=user.id,
                version=1
            )
            db.session.add(article)
            db.session.commit()
            article_id = str(article.id)

        # 2. Upload unattached media
        media_id = _upload_file(client, editor_token).get_json()["id"]

        # 3. Attach it
        resp = client.post(
            "/api/v1/articles/media/attach",
            json={"article_id": article_id, "media_ids": [media_id]},
            headers=_auth(editor_token)
        )
        assert resp.status_code == 200

        with app.app_context():
            asset = MediaAsset.query.filter_by(id=uuid.UUID(media_id)).first()
            assert asset.attachment_status.value == "attached"
            assert str(asset.article_id) == article_id

    def test_cannot_attach_to_others_article(self, client, editor2_token, app):
        from app.models.article import Article, ArticleType, ArticleStatus
        
        with app.app_context():
            from app.models.user import User, UserRole
            # Explicitly create the other editor user
            user1 = User(email="editor1@test.com", full_name="Editor 1", role=UserRole.EDITOR, is_active=True)
            user1.set_password("password123")
            db.session.add(user1)
            db.session.commit()
            
            article = Article(
                title="Editor 1 Article",
                slug="editor-1-article",
                content="...",
                article_type=ArticleType.SOP,
                status=ArticleStatus.DRAFT,
                author_id=user1.id,
                version=1
            )
            db.session.add(article)
            db.session.commit()
            article_id = str(article.id)

        media_id = _upload_file(client, editor2_token).get_json()["id"]

        resp = client.post(
            "/api/v1/articles/media/attach",
            json={"article_id": article_id, "media_ids": [media_id]},
            headers=_auth(editor2_token)
        )
        assert resp.status_code == 403


# ─────────────────────────────────────────────────────────────
# CLEANUP JOB
# ─────────────────────────────────────────────────────────────

class TestMediaCleanup:

    def test_cleanup_removes_expired_temporary_media(self, app, client, editor_token):
        from datetime import datetime, timezone, timedelta
        from app.models.media_asset import AttachmentStatus

        media_id = _upload_file(client, editor_token).get_json()["id"]

        with app.app_context():
            asset = MediaAsset.query.filter_by(id=uuid.UUID(media_id)).first()
            # Fake the creation date to be 25 hours ago
            asset.created_at = datetime.now(timezone.utc) - timedelta(hours=25)
            db.session.commit()

            from app.services.media_service import MediaService
            result = MediaService.cleanup_expired_media()
            assert "Cleaned up 1 expired media assets" in result["message"]

            asset_check = MediaAsset.query.filter_by(id=uuid.UUID(media_id)).first()
            assert asset_check is None

    def test_cleanup_ignores_attached_media(self, app, client, editor_token):
        from datetime import datetime, timezone, timedelta
        from app.models.media_asset import AttachmentStatus

        # Upload and mark attached
        media_id = _upload_file(client, editor_token).get_json()["id"]

        with app.app_context():
            asset = MediaAsset.query.filter_by(id=uuid.UUID(media_id)).first()
            asset.created_at = datetime.now(timezone.utc) - timedelta(hours=25)
            asset.attachment_status = AttachmentStatus.ATTACHED
            asset.article_id = uuid.uuid4() # Fake article ID
            db.session.commit()

            from app.services.media_service import MediaService
            result = MediaService.cleanup_expired_media()
            assert "Cleaned up 0 expired media assets" in result["message"]

            asset_check = MediaAsset.query.filter_by(id=uuid.UUID(media_id)).first()
            assert asset_check is not None
