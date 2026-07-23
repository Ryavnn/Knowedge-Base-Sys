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

class Category(db.Model, BaseModelMixin):
    __tablename__ = "categories"

    name = db.Column(db.String(255), nullable=False)
    slug = db.Column(db.String(300), nullable=False, index=True)
    description = db.Column(db.Text, nullable=True)

    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)

    product = db.relationship("Product", back_populates="categories")
    articles = db.relationship("Article", back_populates="category", lazy="dynamic")

    __table_args__ = (
        db.UniqueConstraint("product_id", "slug", name="uix_product_category_slug"),
    )

    @staticmethod
    def build_unique_slug(name: str, product_id: uuid.UUID, exclude_id: uuid.UUID = None) -> str:
        base_slug = _generate_slug(name)
        candidate = base_slug
        query = Category.query.filter(Category.slug == candidate, Category.product_id == product_id)
        if exclude_id:
            query = query.filter(Category.id != exclude_id)
        counter = 1
        while query.first() is not None:
            suffix = str(uuid.uuid4()).split("-")[0]
            candidate = f"{base_slug}-{suffix}"
            query = Category.query.filter(Category.slug == candidate, Category.product_id == product_id)
            if exclude_id:
                query = query.filter(Category.id != exclude_id)
            counter += 1
        return candidate

    def to_dict(self):
        return {
            "id": str(self.id),
            "name": self.name,
            "slug": self.slug,
            "description": self.description,
            "product_id": str(self.product_id) if self.product_id else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
