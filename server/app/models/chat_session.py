"""
models/chat_session.py
-----------------------
Chat conversation persistence models.
Stores chat sessions and individual messages tied to authenticated users.
"""
import uuid
from app.extensions import db
from app.models.base import BaseModelMixin
from sqlalchemy.dialects.postgresql import UUID


class ChatSession(db.Model, BaseModelMixin):
    """A chat conversation session belonging to an authenticated user."""
    __tablename__ = "chat_sessions"

    user_id = db.Column(UUID(as_uuid=True), db.ForeignKey("users.id"), nullable=False, index=True)
    title = db.Column(db.String(255), default="New Chat", nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    messages = db.relationship(
        "ChatMessage",
        backref="session",
        cascade="all, delete-orphan",
        order_by="ChatMessage.created_at.asc()",
        lazy="dynamic",
    )

    def to_dict(self):
        return {
            "id": str(self.id),
            "user_id": str(self.user_id),
            "title": self.title,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "message_count": self.messages.count(),
        }


class ChatMessage(db.Model, BaseModelMixin):
    """A single message within a chat session."""
    __tablename__ = "chat_messages"

    session_id = db.Column(UUID(as_uuid=True), db.ForeignKey("chat_sessions.id"), nullable=False, index=True)
    role = db.Column(db.String(20), nullable=False)  # 'user' or 'assistant'
    content = db.Column(db.Text, nullable=False)
    sources = db.Column(db.JSON, nullable=True)
    mode = db.Column(db.String(20), default="plain")
    steps = db.Column(db.JSON, nullable=True)

    def to_dict(self):
        return {
            "id": str(self.id),
            "session_id": str(self.session_id),
            "role": self.role,
            "content": self.content,
            "sources": self.sources,
            "mode": self.mode,
            "steps": self.steps,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
