import pytest
import sqlite3
import json

# SQLite adapter to allow writing python lists (for embeddings) directly to SQLite TEXT columns in tests
sqlite3.register_adapter(list, lambda l: json.dumps(l))

from app import create_app
from app.extensions import db


@pytest.fixture
def app():
    """Create and configure a new app instance for each test."""
    app = create_app("testing")
    
    with app.app_context():
        db.create_all()
        yield app
        db.drop_all()

@pytest.fixture
def client(app):
    """A test client for the app."""
    return app.test_client()

@pytest.fixture
def runner(app):
    """A test runner for the app's CLI commands."""
    return app.test_cli_runner()
