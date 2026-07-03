from app.extensions import db
from app.models.base import BaseModelMixin
from sqlalchemy.dialects.postgresql import UUID

class Session(db.Model, BaseModelMixin):
    """
    Session Model for tracking and managing JWT session tokens.
    """
    __tablename__ = "sessions"

    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    jwt_jti = db.Column(db.String(255), unique=True, nullable=False, index=True)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False)
    ip_address = db.Column(db.String(45), nullable=True)  # Supports both IPv4 and IPv6
    user_agent = db.Column(db.Text, nullable=True)
    is_revoked = db.Column(db.Boolean, default=False, nullable=False)

    # Relationships
    user = db.relationship("User", back_populates="sessions")

    def to_dict(self) -> dict:
        """Return dict representation of Session."""
        return {
            "id": str(self.id),
            "user_id": str(self.user_id),
            "jwt_jti": self.jwt_jti,
            "expires_at": self.expires_at.isoformat() if self.expires_at else None,
            "ip_address": self.ip_address,
            "user_agent": self.user_agent,
            "is_revoked": self.is_revoked,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }
