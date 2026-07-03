import os
import pytest
from app.models.user import User, UserRole
from app.models.session import Session
from app.extensions import db
from app.services.bootstrap_service import initialize_system

def test_viewer_registration(client):
    """Test successful viewer registration."""
    response = client.post("/api/v1/auth/register", json={
        "full_name": "John Doe",
        "email": "john@example.com",
        "password": "securepassword123"
    })
    assert response.status_code == 201
    assert response.get_json() == {"message": "Registration successful"}

    with client.application.app_context():
        user = User.query.filter_by(email="john@example.com").first()
        assert user is not None
        assert user.full_name == "John Doe"
        assert user.role == UserRole.VIEWER
        assert user.verify_password("securepassword123") is True
        assert user.is_active is True

def test_duplicate_email_registration(client):
    """Test registration fails with a duplicate email."""
    # First registration
    client.post("/api/v1/auth/register", json={
        "full_name": "First User",
        "email": "duplicate@example.com",
        "password": "password123"
    })
    
    # Second registration with same email
    response = client.post("/api/v1/auth/register", json={
        "full_name": "Second User",
        "email": "duplicate@example.com",
        "password": "password1234"
    })
    assert response.status_code == 400
    assert "email" in response.get_json()["message"].lower()

def test_login_success(client):
    """Test successful login returns token, expiry, and user data."""
    # Register user
    client.post("/api/v1/auth/register", json={
        "full_name": "Jane Doe",
        "email": "jane@example.com",
        "password": "password123"
    })

    # Log in
    response = client.post("/api/v1/auth/login", json={
        "email": "jane@example.com",
        "password": "password123"
    })
    assert response.status_code == 200
    data = response.get_json()
    assert "token" in data
    assert "expires_at" in data
    assert "user" in data
    assert data["user"]["full_name"] == "Jane Doe"
    assert data["user"]["role"] == "viewer"
    
    # Verify session recorded and last_login_at updated
    with client.application.app_context():
        user = User.query.filter_by(email="jane@example.com").first()
        assert user.last_login_at is not None
        session = Session.query.filter_by(user_id=user.id).first()
        assert session is not None
        assert session.is_revoked is False

def test_login_failure(client):
    """Test login fails with invalid credentials or inactive account."""
    # Register user
    client.post("/api/v1/auth/register", json={
        "full_name": "Active User",
        "email": "active@example.com",
        "password": "password123"
    })

    # Incorrect password
    response = client.post("/api/v1/auth/login", json={
        "email": "active@example.com",
        "password": "wrongpassword"
    })
    assert response.status_code == 401
    assert "credentials" in response.get_json()["message"].lower()

    # Non-existent user
    response = client.post("/api/v1/auth/login", json={
        "email": "nonexistent@example.com",
        "password": "password123"
    })
    assert response.status_code == 401

    # Inactive user
    with client.application.app_context():
        user = User.query.filter_by(email="active@example.com").first()
        user.is_active = False
        db.session.commit()

    response = client.post("/api/v1/auth/login", json={
        "email": "active@example.com",
        "password": "password123"
    })
    assert response.status_code == 401
    assert "inactive" in response.get_json()["message"].lower()

def test_jwt_validation_and_me_endpoint(client):
    """Test current user endpoint with valid, invalid, and missing JWT."""
    # Try /me without token
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401

    # Register and login
    client.post("/api/v1/auth/register", json={
        "full_name": "JWT User",
        "email": "jwt@example.com",
        "password": "password123"
    })
    login_resp = client.post("/api/v1/auth/login", json={
        "email": "jwt@example.com",
        "password": "password123"
    })
    token = login_resp.get_json()["token"]

    # Call /me with valid token
    headers = {"Authorization": f"Bearer {token}"}
    response = client.get("/api/v1/auth/me", headers=headers)
    assert response.status_code == 200
    data = response.get_json()
    assert data["email"] == "jwt@example.com"
    assert data["full_name"] == "JWT User"
    assert data["role"] == "viewer"

    # Call /me with invalid token
    bad_headers = {"Authorization": "Bearer badtoken"}
    response = client.get("/api/v1/auth/me", headers=bad_headers)
    assert response.status_code == 422

def test_logout(client):
    """Test successful logout revokes session and blacklists token."""
    # Register and login
    client.post("/api/v1/auth/register", json={
        "full_name": "Logout User",
        "email": "logout@example.com",
        "password": "password123"
    })
    login_resp = client.post("/api/v1/auth/login", json={
        "email": "logout@example.com",
        "password": "password123"
    })
    token = login_resp.get_json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Verify session is active
    with client.application.app_context():
        user = User.query.filter_by(email="logout@example.com").first()
        session = Session.query.filter_by(user_id=user.id).first()
        assert session.is_revoked is False

    # Logout
    logout_resp = client.post("/api/v1/auth/logout", headers=headers)
    assert logout_resp.status_code == 200
    assert logout_resp.get_json() == {"message": "Logged out successfully"}

    # Verify session is revoked in database
    with client.application.app_context():
        session = Session.query.filter_by(user_id=user.id).first()
        assert session.is_revoked is True

    # Try calling /me with blacklisted token
    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 401

def test_rbac_permissions(client):
    """Test role requirements and decorators."""
    # Register temporary test routes on the test application FIRST, before any requests are made
    from app.middleware.jwt_required import admin_required, editor_required, role_required

    @client.application.route("/test-admin-route")
    @admin_required
    def test_admin_route():
        return {"status": "ok"}

    @client.application.route("/test-editor-route")
    @editor_required
    def test_editor_route():
        return {"status": "ok"}

    @client.application.route("/test-role-route")
    @role_required("editor", "admin")
    def test_role_route():
        return {"status": "ok"}

    # Create test editor and admin users
    with client.application.app_context():
        editor = User(email="editor@example.com", full_name="Editor User", role=UserRole.EDITOR)
        editor.set_password("password123")
        admin = User(email="admin@example.com", full_name="Admin User", role=UserRole.ADMIN)
        admin.set_password("password123")
        db.session.add_all([editor, admin])
        db.session.commit()

    # Log in as Editor
    editor_login = client.post("/api/v1/auth/login", json={
        "email": "editor@example.com",
        "password": "password123"
    })
    editor_token = editor_login.get_json()["token"]
    editor_headers = {"Authorization": f"Bearer {editor_token}"}

    # Log in as Admin
    admin_login = client.post("/api/v1/auth/login", json={
        "email": "admin@example.com",
        "password": "password123"
    })
    admin_token = admin_login.get_json()["token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Test test-admin-route with Editor (should get 403)
    resp = client.get("/test-admin-route", headers=editor_headers)
    assert resp.status_code == 403

    # Test test-admin-route with Admin (should get 200)
    resp = client.get("/test-admin-route", headers=admin_headers)
    assert resp.status_code == 200

    # Test test-editor-route with Admin (should get 403)
    resp = client.get("/test-editor-route", headers=admin_headers)
    assert resp.status_code == 403

    # Test test-editor-route with Editor (should get 200)
    resp = client.get("/test-editor-route", headers=editor_headers)
    assert resp.status_code == 200

    # Test test-role-route with Editor and Admin (should get 200)
    resp = client.get("/test-role-route", headers=editor_headers)
    assert resp.status_code == 200
    resp = client.get("/test-role-route", headers=admin_headers)
    assert resp.status_code == 200

def test_admin_bootstrap(client, monkeypatch):
    """Test admin bootstrap logic when no admin exists vs when one does."""
    monkeypatch.setenv("DEFAULT_ADMIN_NAME", "Bootstrap Admin")
    monkeypatch.setenv("DEFAULT_ADMIN_EMAIL", "bootstrap_admin@example.com")
    monkeypatch.setenv("DEFAULT_ADMIN_PASSWORD", "bootstrap_password123")

    with client.application.app_context():
        # Clean users table
        db.session.query(User).delete()
        db.session.commit()

        # Run initialize_system
        initialize_system()

        # Verify admin created
        admin = User.query.filter_by(role=UserRole.ADMIN).first()
        assert admin is not None
        assert admin.email == "bootstrap_admin@example.com"
        assert admin.full_name == "Bootstrap Admin"
        assert admin.verify_password("bootstrap_password123") is True

        # Run again (should log and skip without duplicating)
        initialize_system()
        admin_count = User.query.filter_by(role=UserRole.ADMIN).count()
        assert admin_count == 1

def test_admin_bootstrap_missing_env(client, monkeypatch):
    """Test admin bootstrap raises RuntimeError when env is missing and no admin exists."""
    monkeypatch.delenv("DEFAULT_ADMIN_NAME", raising=False)
    monkeypatch.delenv("DEFAULT_ADMIN_EMAIL", raising=False)
    monkeypatch.delenv("DEFAULT_ADMIN_PASSWORD", raising=False)

    with client.application.app_context():
        # Clean users table
        db.session.query(User).delete()
        db.session.commit()

        # Run initialize_system and expect RuntimeError
        with pytest.raises(RuntimeError) as excinfo:
            initialize_system()
        assert "System initialization failed" in str(excinfo.value)

