import enum
import uuid
import bcrypt
from app.extensions import db
from app.models.base import BaseModelMixin
from sqlalchemy.dialects.postgresql import UUID

class UserRole(str, enum.Enum):
    """Enumeration of system roles."""
    VIEWER = "viewer"
    EDITOR = "editor"
    ADMIN = "admin"

class User(db.Model, BaseModelMixin):
    """
    User Model representing system accounts.
    """
    __tablename__ = "users"

    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    full_name = db.Column(db.String(255), nullable=False)
    role = db.Column(
        db.Enum(UserRole, name="user_role_enum", native_enum=True),
        default=UserRole.VIEWER,
        nullable=False
    )
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_login_at = db.Column(db.DateTime(timezone=True), nullable=True)

    # Relationships
    sessions = db.relationship("Session", back_populates="user", cascade="all, delete-orphan")

    def set_password(self, password: str) -> None:
        """Hash a password using bcrypt and store it."""
        if not password or len(password) < 8:
            raise ValueError("Password must be at least 8 characters long.")
        hashed = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt())
        self.password_hash = hashed.decode("utf-8")

    def verify_password(self, password: str) -> bool:
        """Verify the password against the stored bcrypt hash."""
        if not self.password_hash or not password:
            return False
        return bcrypt.checkpw(password.encode("utf-8"), self.password_hash.encode("utf-8"))

    def to_dict(self) -> dict:
        """Return dict representation of User."""
        return {
            "id": str(self.id),
            "email": self.email,
            "full_name": self.full_name,
            "role": self.role.value if isinstance(self.role, UserRole) else self.role,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "last_login_at": self.last_login_at.isoformat() if self.last_login_at else None
        }
