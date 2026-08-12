import uuid
from app.extensions import db
from app.models.base import BaseModelMixin
from sqlalchemy.dialects.postgresql import UUID, JSONB

class Changelog(db.Model, BaseModelMixin):
    __tablename__ = "changelogs"

    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    version = db.Column(db.String(50), nullable=False)
    title = db.Column(db.String(500), nullable=False)
    description = db.Column(db.Text, nullable=True)
    
    improvements = db.Column(JSONB, nullable=False, default=list)
    fixes = db.Column(JSONB, nullable=False, default=list)
    breaking_changes = db.Column(JSONB, nullable=False, default=list)
    
    published_at = db.Column(db.DateTime(timezone=True), nullable=False, default=db.func.now())

    product = db.relationship("Product", backref=db.backref("changelogs", cascade="all, delete-orphan", lazy="dynamic"))

    def to_dict(self):
        return {
            "id": str(self.id),
            "product_id": str(self.product_id),
            "version": self.version,
            "title": self.title,
            "description": self.description,
            "improvements": self.improvements,
            "fixes": self.fixes,
            "breaking_changes": self.breaking_changes,
            "published_at": self.published_at.isoformat() if self.published_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
