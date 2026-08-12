import logging
import re
from datetime import datetime, timezone
from flask import current_app
from flask_jwt_extended import create_access_token, get_jti

from app.extensions import db
from app.models.user import User, UserRole
from app.models.session import Session
from app.exceptions import ValidationError, AuthenticationError, NotFoundError

class AuthService:
    """
    AuthService handles the core business logic for authentication,
    user registration, session management, and role validation.
    """

    @staticmethod
    def register_viewer(full_name: str, email: str, password: str) -> dict:
        """
        Register a new user with the VIEWER role.
        """
        if not email:
            raise ValidationError("Email is required.")
        
        # Simple email validation pattern
        email_pattern = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
        if not re.match(email_pattern, email):
            raise ValidationError("Invalid email address format.")

        if not password or len(password) < 8:
            raise ValidationError("Password must be at least 8 characters long.")

        if not full_name or not full_name.strip():
            raise ValidationError("Full name is required.")

        # Check if email is already taken
        existing_user = User.query.filter_by(email=email).first()
        if existing_user:
            raise ValidationError("Email address is already registered.")

        try:
            user = User(
                email=email,
                full_name=full_name.strip(),
                role=UserRole.VIEWER,
                is_active=True
            )
            user.set_password(password)
            db.session.add(user)
            db.session.commit()
            logging.info(f"Viewer registration successful for email: {email}")
            return {"message": "Registration successful"}
        except Exception as e:
            db.session.rollback()
            logging.error(f"Error during viewer registration: {e}")
            raise e

    @staticmethod
    def login(email: str, password: str, ip_address: str = None, user_agent: str = None) -> dict:
        """
        Authenticate a user, update their login timestamp, enforce session limits,
        and generate a new JWT session.
        """
        if not email or not password:
            raise AuthenticationError("Email and password are required.")

        user = User.query.filter_by(email=email).first()

        # Check credentials
        if not user or not user.verify_password(password):
            logging.warning(f"Failed login attempt for email: {email}")
            raise AuthenticationError("Invalid credentials.")

        # Check if account is active
        if not user.is_active:
            logging.warning(f"Login attempt for inactive account: {email}")
            raise AuthenticationError("Account is inactive. Please contact support.")

        # Compute token expiry
        expires_delta = current_app.config["JWT_ACCESS_TOKEN_EXPIRES"]
        expires_at = datetime.now(timezone.utc) + expires_delta

        # Create JWT access token with user role in additional claims
        # Identity is the user ID string
        token = create_access_token(
            identity=str(user.id),
            additional_claims={"role": user.role.value if isinstance(user.role, UserRole) else user.role},
            expires_delta=expires_delta
        )
        jti = get_jti(token)

        # Enforce MAX_CONCURRENT_SESSIONS limit
        try:
            active_sessions = Session.query.filter_by(user_id=user.id, is_revoked=False) \
                                           .order_by(Session.created_at.asc()).all()
            max_sessions = current_app.config.get("MAX_CONCURRENT_SESSIONS", 3)

            # Revoke oldest sessions to make room for the new one
            while len(active_sessions) >= max_sessions:
                oldest_session = active_sessions.pop(0)
                oldest_session.is_revoked = True
                db.session.add(oldest_session)
                logging.info(f"Revoking oldest session {oldest_session.jwt_jti} for user {user.email}")
            
            # Create session record
            new_session = Session(
                user_id=user.id,
                jwt_jti=jti,
                expires_at=expires_at,
                ip_address=ip_address,
                user_agent=user_agent,
                is_revoked=False
            )
            db.session.add(new_session)

            # Update last login timestamp
            user.last_login_at = datetime.now(timezone.utc)
            db.session.add(user)

            db.session.commit()
            logging.info(f"Successful login for user: {email}, JTI: {jti}")
        except Exception as e:
            db.session.rollback()
            logging.error(f"Error establishing session for user {email}: {e}")
            raise e

        return {
            "token": token,
            "expires_at": expires_at.isoformat(),
            "user": {
                "id": str(user.id),
                "full_name": user.full_name,
                "role": user.role.value if isinstance(user.role, UserRole) else user.role
            }
        }

    @staticmethod
    def logout(jti: str) -> dict:
        """
        Revoke a session in the database by its JTI (JWT identifier).
        """
        session_record = Session.query.filter_by(jwt_jti=jti).first()
        if not session_record:
            raise NotFoundError("Session not found.")

        if session_record.is_revoked:
            return {"message": "Session already revoked."}

        try:
            session_record.is_revoked = True
            db.session.commit()
            logging.info(f"Successfully logged out session JTI: {jti}")
            return {"message": "Logged out successfully"}
        except Exception as e:
            db.session.rollback()
            logging.error(f"Failed to revoke session JTI {jti}: {e}")
            raise e

    @staticmethod
    def create_editor(full_name: str, email: str, password: str) -> dict:
        """
        Create a new user account with the EDITOR role.
        Only callable by an admin.
        """
        if not email:
            raise ValidationError("Email is required.")

        email_pattern = r"^[^\@\s]+@[^\@\s]+\.[^\@\s]+$"
        if not re.match(email_pattern, email):
            raise ValidationError("Invalid email address format.")

        if not password or len(password) < 8:
            raise ValidationError("Password must be at least 8 characters long.")

        if not full_name or not full_name.strip():
            raise ValidationError("Full name is required.")

        existing_user = User.query.filter_by(email=email).first()
        if existing_user:
            raise ValidationError("Email address is already registered.")

        try:
            user = User(
                email=email,
                full_name=full_name.strip(),
                role=UserRole.EDITOR,
                is_active=True
            )
            user.set_password(password)
            db.session.add(user)
            db.session.commit()
            logging.info(f"Editor account created for email: {email}")
            return user.to_dict()
        except Exception as e:
            db.session.rollback()
            logging.error(f"Error creating editor account: {e}")
            raise e

    @staticmethod
    def list_users() -> list:
        """
        Return all users ordered by creation date (newest first).
        """
        users = User.query.order_by(User.created_at.desc()).all()
        return [u.to_dict() for u in users]

    @staticmethod
    def toggle_user_active(user_id: str) -> dict:
        """
        Toggle the is_active flag for a user.
        Returns the updated user dict.
        """
        import uuid as _uuid
        try:
            uuid_user_id = _uuid.UUID(user_id) if isinstance(user_id, str) else user_id
        except (ValueError, TypeError):
            raise ValidationError("Invalid user ID format.")

        user = User.query.filter_by(id=uuid_user_id).first()
        if not user:
            raise NotFoundError("User not found.")

        try:
            user.is_active = not user.is_active
            db.session.commit()
            status = "activated" if user.is_active else "deactivated"
            logging.info(f"User {user.email} {status}.")
            return user.to_dict()
        except Exception as e:
            db.session.rollback()
            logging.error(f"Error toggling user active status: {e}")
            raise e

    @staticmethod
    def get_current_user(user_id: str) -> dict:
        """
        Retrieve details of the currently logged-in user.
        """
        import uuid
        try:
            uuid_user_id = uuid.UUID(user_id) if isinstance(user_id, str) else user_id
        except (ValueError, TypeError):
            raise ValidationError("Invalid user ID format.")
            
        user = User.query.filter_by(id=uuid_user_id).first()
        if not user:
            raise NotFoundError("User not found.")


        return {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role.value if isinstance(user.role, UserRole) else user.role,
            "last_login_at": user.last_login_at.isoformat() if user.last_login_at else None
        }

    @staticmethod
    def request_password_reset(email: str, frontend_url: str) -> dict:
        """
        Generate a password reset token and send it via email.
        """
        from itsdangerous import URLSafeTimedSerializer
        from app.services.mail_service import MailService

        user = User.query.filter_by(email=email).first()
        if not user:
            # Return success anyway to prevent enumeration
            return {"message": "If an account with that email exists, a password reset link has been sent."}
            
        serializer = URLSafeTimedSerializer(current_app.config['SECRET_KEY'])
        token = serializer.dumps(user.email, salt='password-reset-salt')
        
        # Build the reset link
        reset_link = f"{frontend_url}/reset-password?token={token}"
        
        MailService.send_reset_password_email(email, reset_link)
        
        return {"message": "If an account with that email exists, a password reset link has been sent."}

    @staticmethod
    def reset_password(token: str, new_password: str) -> dict:
        from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
        
        if not new_password or len(new_password) < 8:
            raise ValidationError("Password must be at least 8 characters long.")
            
        serializer = URLSafeTimedSerializer(current_app.config['SECRET_KEY'])
        
        try:
            # Token expires in 15 minutes (900 seconds)
            email = serializer.loads(token, salt='password-reset-salt', max_age=900)
        except SignatureExpired:
            raise ValidationError("The password reset link has expired.")
        except BadSignature:
            raise ValidationError("Invalid password reset link.")
            
        user = User.query.filter_by(email=email).first()
        if not user:
            raise NotFoundError("User not found.")
            
        try:
            user.set_password(new_password)
            db.session.commit()
            logging.info(f"Password reset successfully for user: {email}")
            return {"message": "Password reset successfully."}
        except Exception as e:
            db.session.rollback()
            logging.error(f"Error resetting password for {email}: {e}")
            raise e
