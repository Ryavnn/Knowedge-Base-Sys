"""
tests/test_articles.py
──────────────────────
Unit/integration tests for Article Management (Module 5).

Covers:
  - Create article (editor, admin)
  - Duplicate slug handling
  - Update article + version snapshot creation
  - Version counter increment
  - Slug regeneration on title change
  - List articles with filters, search, pagination
  - Get article by slug (role-based visibility)
  - Ownership restrictions (editor cannot edit another's article)
  - Viewer restrictions (cannot create; can only see published articles)
"""

import uuid
import pytest
from app import create_app
from app.extensions import db
from app.models.user import User, UserRole
from app.models.article import Article, ArticleStatus, ArticleType
from app.models.article_version import ArticleVersion


# ─────────────────────────────────────────────────────────────
# Fixtures
# ─────────────────────────────────────────────────────────────

@pytest.fixture(scope="function")
def app():
    """Create isolated testing app per test function."""
    application = create_app("testing")
    with application.app_context():
        db.create_all()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


# ── User fixtures ────────────────────────────────────────────

def _make_user(role: UserRole, email: str, password: str = "password123") -> User:
    user = User(email=email, full_name=f"{role.value} User", role=role, is_active=True)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return user


def _login(client, email: str, password: str = "password123") -> str:
    """Log in and return the JWT access token."""
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert resp.status_code == 200, f"Login failed for {email}: {resp.get_json()}"
    return resp.get_json()["token"]


@pytest.fixture
def admin_token(app, client):
    with app.app_context():
        _make_user(UserRole.ADMIN, "admin@test.com")
    return _login(client, "admin@test.com")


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
def viewer_token(app, client):
    with app.app_context():
        _make_user(UserRole.VIEWER, "viewer@test.com")
    return _login(client, "viewer@test.com")


# ── Helper ───────────────────────────────────────────────────

def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _create_article(client, token: str, **overrides) -> dict:
    """POST /api/v1/articles and return the JSON body."""
    payload = {
        "title": "Patient Registration SOP",
        "content": "Step 1: Verify patient ID.",
        "article_type": "sop",
        "summary": "How to register a patient.",
    }
    payload.update(overrides)
    resp = client.post("/api/v1/articles", json=payload, headers=_auth(token))
    return resp


# ─────────────────────────────────────────────────────────────
# CREATE ARTICLE
# ─────────────────────────────────────────────────────────────

class TestCreateArticle:

    def test_editor_can_create_article(self, client, editor_token):
        resp = _create_article(client, editor_token)
        assert resp.status_code == 201
        data = resp.get_json()
        assert data["status"] == "draft"
        assert data["version"] == 1
        assert data["slug"] == "patient-registration-sop"

    def test_admin_can_create_article(self, client, admin_token):
        resp = _create_article(client, admin_token)
        assert resp.status_code == 201
        assert resp.get_json()["status"] == "draft"

    def test_viewer_cannot_create_article(self, client, viewer_token):
        resp = _create_article(client, viewer_token)
        assert resp.status_code == 403

    def test_create_article_missing_title(self, client, editor_token):
        resp = client.post(
            "/api/v1/articles",
            json={"content": "Some content", "article_type": "faq"},
            headers=_auth(editor_token),
        )
        assert resp.status_code == 400

    def test_create_article_missing_content(self, client, editor_token):
        resp = client.post(
            "/api/v1/articles",
            json={"title": "FAQ Article", "article_type": "faq"},
            headers=_auth(editor_token),
        )
        assert resp.status_code == 400

    def test_create_article_invalid_type(self, client, editor_token):
        resp = client.post(
            "/api/v1/articles",
            json={"title": "Bad type", "content": "...", "article_type": "invalid"},
            headers=_auth(editor_token),
        )
        assert resp.status_code == 400

    def test_create_article_requires_auth(self, client):
        resp = client.post("/api/v1/articles", json={"title": "x"})
        assert resp.status_code == 401

    def test_create_article_returns_id_and_slug(self, client, editor_token):
        resp = _create_article(client, editor_token, title="My New Guide")
        data = resp.get_json()
        assert "id" in data
        assert data["slug"] == "my-new-guide"


# ─────────────────────────────────────────────────────────────
# SLUG GENERATION
# ─────────────────────────────────────────────────────────────

class TestSlugGeneration:

    def test_slug_is_url_safe(self, client, editor_token):
        resp = _create_article(client, editor_token, title="Hello World! #1 (Test)")
        assert resp.status_code == 201
        slug = resp.get_json()["slug"]
        assert " " not in slug
        assert "#" not in slug

    def test_duplicate_slug_gets_unique_suffix(self, app, client, editor_token, admin_token):
        """Two articles with the same title must get unique slugs."""
        r1 = _create_article(client, editor_token, title="FAQ Guide")
        r2 = _create_article(client, admin_token, title="FAQ Guide")
        assert r1.status_code == 201
        assert r2.status_code == 201
        slug1 = r1.get_json()["slug"]
        slug2 = r2.get_json()["slug"]
        assert slug1 != slug2
        # Both must start with "faq-guide"
        assert slug1.startswith("faq-guide")
        assert slug2.startswith("faq-guide")

    def test_slug_lowercased(self, client, editor_token):
        resp = _create_article(client, editor_token, title="CamelCase Title")
        slug = resp.get_json()["slug"]
        assert slug == slug.lower()


# ─────────────────────────────────────────────────────────────
# UPDATE ARTICLE & VERSIONING
# ─────────────────────────────────────────────────────────────

class TestUpdateArticle:

    def _created_id(self, client, token):
        resp = _create_article(client, token)
        return resp.get_json()["id"]

    def test_editor_can_update_own_article(self, client, editor_token):
        article_id = self._created_id(client, editor_token)
        resp = client.patch(
            f"/api/v1/articles/{article_id}",
            json={"title": "Updated Title", "change_summary": "Fixed typo"},
            headers=_auth(editor_token),
        )
        assert resp.status_code == 200
        data = resp.get_json()
        assert data["message"] == "Article updated"
        assert data["version"] == 2

    def test_update_increments_version(self, client, editor_token):
        article_id = self._created_id(client, editor_token)
        for expected_version in range(2, 5):
            resp = client.patch(
                f"/api/v1/articles/{article_id}",
                json={"content": f"Update #{expected_version}"},
                headers=_auth(editor_token),
            )
            assert resp.status_code == 200
            assert resp.get_json()["version"] == expected_version

    def test_update_creates_version_snapshot(self, app, client, editor_token):
        article_id = self._created_id(client, editor_token)
        client.patch(
            f"/api/v1/articles/{article_id}",
            json={"content": "New content"},
            headers=_auth(editor_token),
        )
        with app.app_context():
            versions = ArticleVersion.query.filter_by(
                article_id=uuid.UUID(article_id)
            ).all()
        assert len(versions) == 1
        assert versions[0].version_number == 1
        assert versions[0].content_snapshot["content"] == "Step 1: Verify patient ID."

    def test_update_title_regenerates_slug(self, app, client, editor_token):
        article_id = self._created_id(client, editor_token)
        client.patch(
            f"/api/v1/articles/{article_id}",
            json={"title": "New Unique Title XYZ"},
            headers=_auth(editor_token),
        )
        with app.app_context():
            article = Article.query.filter_by(id=uuid.UUID(article_id)).first()
            assert article.slug == "new-unique-title-xyz"

    def test_admin_can_update_any_article(self, client, editor_token, admin_token):
        article_id = self._created_id(client, editor_token)
        resp = client.patch(
            f"/api/v1/articles/{article_id}",
            json={"summary": "Admin changed this."},
            headers=_auth(admin_token),
        )
        assert resp.status_code == 200

    def test_editor_cannot_update_others_article(self, client, editor_token, editor2_token):
        article_id = self._created_id(client, editor_token)
        resp = client.patch(
            f"/api/v1/articles/{article_id}",
            json={"content": "Malicious edit"},
            headers=_auth(editor2_token),
        )
        assert resp.status_code == 403

    def test_update_no_fields_returns_400(self, client, editor_token):
        article_id = self._created_id(client, editor_token)
        resp = client.patch(
            f"/api/v1/articles/{article_id}",
            json={},
            headers=_auth(editor_token),
        )
        assert resp.status_code == 400

    def test_update_nonexistent_article_returns_404(self, client, editor_token):
        resp = client.patch(
            f"/api/v1/articles/{uuid.uuid4()}",
            json={"title": "Ghost"},
            headers=_auth(editor_token),
        )
        assert resp.status_code == 404


# ─────────────────────────────────────────────────────────────
# LIST ARTICLES
# ─────────────────────────────────────────────────────────────

class TestListArticles:

    def _seed_articles(self, client, editor_token, admin_token):
        """Create 3 draft + 1 published article."""
        for i in range(3):
            _create_article(client, editor_token, title=f"Draft Article {i}", article_type="sop")
        _create_article(client, admin_token, title="Published Guide", article_type="guide")

    def test_authenticated_user_can_list(self, client, editor_token, admin_token):
        self._seed_articles(client, editor_token, admin_token)
        resp = client.get("/api/v1/articles", headers=_auth(editor_token))
        assert resp.status_code == 200
        data = resp.get_json()
        assert "articles" in data
        assert "page" in data
        assert "pages" in data
        assert "total" in data

    def test_unauthenticated_list_returns_401(self, client):
        resp = client.get("/api/v1/articles")
        assert resp.status_code == 401

    def test_viewer_sees_only_published(self, app, client, editor_token, viewer_token):
        """Seed: 2 drafts (editor), 0 published → viewer sees 0."""
        _create_article(client, editor_token, title="Secret Draft 1")
        _create_article(client, editor_token, title="Secret Draft 2")
        resp = client.get("/api/v1/articles", headers=_auth(viewer_token))
        data = resp.get_json()
        assert data["total"] == 0

    def test_editor_sees_own_drafts(self, client, editor_token):
        _create_article(client, editor_token, title="My Draft Article")
        resp = client.get("/api/v1/articles", headers=_auth(editor_token))
        data = resp.get_json()
        assert data["total"] >= 1

    def test_admin_sees_all_articles(self, client, editor_token, admin_token):
        _create_article(client, editor_token, title="Editor Draft")
        _create_article(client, admin_token, title="Admin Draft")
        resp = client.get("/api/v1/articles", headers=_auth(admin_token))
        data = resp.get_json()
        assert data["total"] >= 2

    def test_filter_by_status(self, client, editor_token):
        _create_article(client, editor_token, title="Draft Filter Test")
        resp = client.get(
            "/api/v1/articles?status=draft",
            headers=_auth(editor_token),
        )
        assert resp.status_code == 200
        data = resp.get_json()
        for article in data["articles"]:
            assert article["status"] == "draft"

    def test_filter_by_invalid_status_returns_400(self, client, editor_token):
        resp = client.get(
            "/api/v1/articles?status=nonexistent",
            headers=_auth(editor_token),
        )
        assert resp.status_code == 400

    def test_filter_by_article_type(self, client, editor_token):
        _create_article(client, editor_token, title="SOP Article", article_type="sop")
        _create_article(client, editor_token, title="FAQ Article", article_type="faq")
        resp = client.get(
            "/api/v1/articles?type=sop",
            headers=_auth(editor_token),
        )
        data = resp.get_json()
        for article in data["articles"]:
            assert article["article_type"] == "sop"

    def test_search_by_title(self, client, editor_token):
        _create_article(client, editor_token, title="Unique Searchable Title Zephyr")
        resp = client.get(
            "/api/v1/articles?q=zephyr",
            headers=_auth(editor_token),
        )
        data = resp.get_json()
        assert data["total"] >= 1
        titles = [a["title"] for a in data["articles"]]
        assert any("Zephyr" in t for t in titles)

    def test_search_by_summary(self, client, editor_token):
        _create_article(
            client,
            editor_token,
            title="Ordinary Title",
            summary="Totally unique summary phrase XYZQwerty",
        )
        resp = client.get(
            "/api/v1/articles?q=XYZQwerty",
            headers=_auth(editor_token),
        )
        data = resp.get_json()
        assert data["total"] >= 1

    def test_pagination_structure(self, client, editor_token):
        for i in range(5):
            _create_article(client, editor_token, title=f"Page Test Article {i}")
        resp = client.get(
            "/api/v1/articles?page=1&limit=2",
            headers=_auth(editor_token),
        )
        data = resp.get_json()
        assert len(data["articles"]) <= 2
        assert data["page"] == 1
        assert data["pages"] >= 1

    def test_second_page_returns_different_results(self, client, editor_token):
        for i in range(6):
            _create_article(client, editor_token, title=f"Pagination Article {i}")
        r1 = client.get("/api/v1/articles?page=1&limit=3", headers=_auth(editor_token)).get_json()
        r2 = client.get("/api/v1/articles?page=2&limit=3", headers=_auth(editor_token)).get_json()
        ids_page1 = {a["id"] for a in r1["articles"]}
        ids_page2 = {a["id"] for a in r2["articles"]}
        assert ids_page1.isdisjoint(ids_page2)


# ─────────────────────────────────────────────────────────────
# GET SINGLE ARTICLE
# ─────────────────────────────────────────────────────────────

class TestGetArticle:

    def test_admin_can_get_draft_article(self, client, editor_token, admin_token):
        resp = _create_article(client, editor_token)
        slug = resp.get_json()["slug"]
        get_resp = client.get(f"/api/v1/articles/{slug}", headers=_auth(admin_token))
        assert get_resp.status_code == 200
        data = get_resp.get_json()
        assert data["slug"] == slug
        assert "media_assets" in data
        assert "author" in data

    def test_editor_can_get_own_draft(self, client, editor_token):
        resp = _create_article(client, editor_token)
        slug = resp.get_json()["slug"]
        get_resp = client.get(f"/api/v1/articles/{slug}", headers=_auth(editor_token))
        assert get_resp.status_code == 200

    def test_viewer_cannot_get_draft(self, client, editor_token, viewer_token):
        resp = _create_article(client, editor_token)
        slug = resp.get_json()["slug"]
        get_resp = client.get(f"/api/v1/articles/{slug}", headers=_auth(viewer_token))
        assert get_resp.status_code == 403

    def test_nonexistent_slug_returns_404(self, client, editor_token):
        resp = client.get("/api/v1/articles/no-such-slug", headers=_auth(editor_token))
        assert resp.status_code == 404

    def test_article_response_includes_version(self, client, editor_token):
        resp = _create_article(client, editor_token)
        slug = resp.get_json()["slug"]
        data = client.get(f"/api/v1/articles/{slug}", headers=_auth(editor_token)).get_json()
        assert "version" in data
        assert data["version"] == 1

    def test_editor_cannot_get_other_editors_draft(self, client, editor_token, editor2_token):
        resp = _create_article(client, editor_token)
        slug = resp.get_json()["slug"]
        get_resp = client.get(f"/api/v1/articles/{slug}", headers=_auth(editor2_token))
        assert get_resp.status_code == 403


# ─────────────────────────────────────────────────────────────
# VERSION HISTORY
# ─────────────────────────────────────────────────────────────

class TestVersionHistory:

    def test_versions_endpoint_returns_list(self, client, editor_token):
        article_id = _create_article(client, editor_token).get_json()["id"]
        client.patch(
            f"/api/v1/articles/{article_id}",
            json={"content": "First update"},
            headers=_auth(editor_token),
        )
        resp = client.get(
            f"/api/v1/articles/{article_id}/versions",
            headers=_auth(editor_token),
        )
        assert resp.status_code == 200
        data = resp.get_json()
        assert "versions" in data
        assert len(data["versions"]) == 1

    def test_multiple_updates_create_multiple_versions(self, client, editor_token):
        article_id = _create_article(client, editor_token).get_json()["id"]
        for i in range(3):
            client.patch(
                f"/api/v1/articles/{article_id}",
                json={"content": f"Update {i}"},
                headers=_auth(editor_token),
            )
        resp = client.get(
            f"/api/v1/articles/{article_id}/versions",
            headers=_auth(editor_token),
        )
        assert len(resp.get_json()["versions"]) == 3

    def test_version_snapshot_contains_correct_fields(self, client, editor_token):
        article_id = _create_article(client, editor_token).get_json()["id"]
        client.patch(
            f"/api/v1/articles/{article_id}",
            json={"content": "Modified", "change_summary": "Improved wording"},
            headers=_auth(editor_token),
        )
        versions = client.get(
            f"/api/v1/articles/{article_id}/versions",
            headers=_auth(editor_token),
        ).get_json()["versions"]
        v = versions[0]
        assert "content_snapshot" in v
        assert "title" in v["content_snapshot"]
        assert "content" in v["content_snapshot"]
        assert v["change_summary"] == "Improved wording"


# ─────────────────────────────────────────────────────────────
# ARTICLE MEDIA ATTACHMENT
# ─────────────────────────────────────────────────────────────

class TestArticleMediaAttachment:

    def test_create_article_with_upload_session_id_attaches_media(self, client, editor_token, app):
        import uuid
        session_id = str(uuid.uuid4())

        # 1. Upload unattached media with the session ID
        import io
        content = b"fake png"
        data = {
            "file": (io.BytesIO(content), "test.png", "image/png"),
            "upload_session_id": session_id,
        }
        resp_upload = client.post(
            "/api/v1/articles/media/upload",
            data=data,
            content_type="multipart/form-data",
            headers=_auth(editor_token),
        )
        media_id = resp_upload.get_json()["id"]

        # 2. Create article passing the session ID
        resp_create = _create_article(client, editor_token, upload_session_id=session_id)
        assert resp_create.status_code == 201
        article_id = resp_create.get_json()["id"]

        # 3. Verify media was attached
        from app.models.media_asset import MediaAsset, AttachmentStatus
        with app.app_context():
            asset = MediaAsset.query.filter_by(id=uuid.UUID(media_id)).first()
            assert asset is not None
            assert str(asset.article_id) == article_id
            assert asset.attachment_status.value == "attached"
