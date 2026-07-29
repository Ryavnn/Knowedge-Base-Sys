from app import create_app
from app.extensions import db
from sqlalchemy import text

app = create_app()
with app.app_context():
    try:
        db.session.execute(text("ALTER TYPE article_status_enum ADD VALUE 'changes_requested';"))
        db.session.commit()
        print("Enum updated successfully.")
    except Exception as e:
        print("Error (or already exists):", e)
