import uuid
import re
from app.extensions import db
from app.models.base import BaseModelMixin
from sqlalchemy.dialects.postgresql import UUID

def _generate_slug(title: str) -> str:
    slug = title.lower().strip()
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"[\s_]+", "-", slug)
    slug = re.sub(r"-+", "-", slug)
    return slug.strip("-")

class Product(db.Model, BaseModelMixin):
    __tablename__ = "products"

    name = db.Column(db.String(255), nullable=False)
    slug = db.Column(db.String(300), unique=True, nullable=False, index=True)
    description = db.Column(db.Text, nullable=True)

    categories = db.relationship("Category", back_populates="product", cascade="all, delete-orphan", lazy="dynamic")
    articles = db.relationship("Article", back_populates="product", cascade="all, delete-orphan", lazy="dynamic")

    @staticmethod
    def build_unique_slug(name: str, exclude_id: uuid.UUID = None) -> str:
        base_slug = _generate_slug(name)
        candidate = base_slug
        query = Product.query.filter(Product.slug == candidate)
        if exclude_id:
            query = query.filter(Product.id != exclude_id)
        counter = 1
        while query.first() is not None:
            suffix = str(uuid.uuid4()).split("-")[0]
            candidate = f"{base_slug}-{suffix}"
            query = Product.query.filter(Product.slug == candidate)
            if exclude_id:
                query = query.filter(Product.id != exclude_id)
            counter += 1
        return candidate

    def to_dict(self):
        return {
            "id": str(self.id),
            "name": self.name,
            "slug": self.slug,
            "description": self.description,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
