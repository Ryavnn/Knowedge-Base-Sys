from app import create_app
from app.extensions import db
from app.models.user import User, UserRole
from app.models.product import Product
from app.services.changelog_service import ChangelogService
from flask_jwt_extended import create_access_token

app = create_app('testing')
with app.app_context():
    db.create_all()
    # Create test user
    u = User(email="test@test.com", full_name="Test", role=UserRole.ADMIN)
    u.set_password("password123")
    db.session.add(u)
    
    # Create test product
    p = Product(name="Test Product", slug="test-prod")
    db.session.add(p)
    db.session.commit()

    token = create_access_token(identity=str(u.id))
    client = app.test_client()
    
    res = client.post("/api/v1/changelogs", 
        json={
            "product_id": str(p.id),
            "version": "1.0.0",
            "title": "Test Title",
            "description": "Test Desc",
            "improvements": ["Imp 1"],
            "fixes": [],
            "breaking_changes": []
        },
        headers={"Authorization": f"Bearer {token}"}
    )
    print("STATUS:", res.status_code)
    print("DATA:", res.get_json())
