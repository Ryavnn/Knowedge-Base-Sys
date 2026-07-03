import os
import logging
import sqlalchemy as sa
from app.extensions import db
from app.models.user import User, UserRole

def initialize_system() -> None:
    """
    Bootstrap the system on startup.
    Checks if any admin user exists in the database. If not, it creates a default
    admin account using credentials provided in environment variables:
      - DEFAULT_ADMIN_NAME
      - DEFAULT_ADMIN_EMAIL
      - DEFAULT_ADMIN_PASSWORD

    Raises RuntimeError if no admin exists and any configuration variable is missing.
    """
    logging.info("Running system bootstrap check...")

    try:
        # Check if database has the 'users' table.
        # This prevents failure if bootstrap is called before tables are created/migrated.
        engine = db.engine
        inspector = sa.inspect(engine)
        if not inspector.has_table("users"):
            logging.warning("Database table 'users' does not exist yet. Skipping bootstrap.")
            return
    except Exception as e:
        logging.warning(f"Could not inspect database tables: {e}. Skipping bootstrap.")
        return

    try:
        # Check if any admin user exists
        admin_exists = db.session.query(User).filter(User.role == UserRole.ADMIN).first() is not None
        if admin_exists:
            logging.info("Admin user already exists. System bootstrap completed (no action taken).")
            return
    except Exception as e:
        logging.error(f"Error checking for existing admin: {e}. Skipping bootstrap.")
        return

    # Admin does not exist, fetch env variables
    name = os.environ.get("DEFAULT_ADMIN_NAME")
    email = os.environ.get("DEFAULT_ADMIN_EMAIL")
    password = os.environ.get("DEFAULT_ADMIN_PASSWORD")

    if not name or not email or not password:
        error_msg = (
            "System initialization failed: No Admin user found, and one or more of "
            "DEFAULT_ADMIN_NAME, DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD are not set."
        )
        logging.critical(error_msg)
        raise RuntimeError(error_msg)

    try:
        logging.info(f"No admin user found. Creating default admin with email: {email}")
        admin = User(
            email=email,
            full_name=name,
            role=UserRole.ADMIN,
            is_active=True
        )
        admin.set_password(password)
        db.session.add(admin)
        db.session.commit()
        logging.info("Default admin user created successfully.")
    except Exception as e:
        db.session.rollback()
        logging.error(f"Failed to create default admin during bootstrap: {e}")
        raise e
