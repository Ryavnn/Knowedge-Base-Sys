import uuid
from app.extensions import db
from app.models.base import BaseModelMixin
from sqlalchemy.dialects.postgresql import UUID
import enum


class ChangelogCategory(enum.Enum):
    feature = "feature"
    fix = "fix"
    improvement = "improvement"
    breaking = "breaking"


class Changelog(db.Model, BaseModelMixin):
    __tablename__ = "changelogs"

    version = db.Column(db.String(50), nullable=False)
    title = db.Column(db.String(500), nullable=False)
    description = db.Column(db.Text, nullable=True)
    category = db.Column(
        db.Enum(ChangelogCategory, name="changelog_category_enum"),
        nullable=False,
        default=ChangelogCategory.feature,
    )
    published_at = db.Column(db.DateTime(timezone=True), nullable=False, default=db.func.now())

    def to_dict(self):
        return {
            "id": str(self.id),
            "version": self.version,
            "title": self.title,
            "description": self.description,
            "category": self.category.value if self.category else None,
            "published_at": self.published_at.isoformat() if self.published_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
