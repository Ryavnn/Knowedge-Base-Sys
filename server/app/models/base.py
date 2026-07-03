import uuid
from app.extensions import db
from sqlalchemy.dialects.postgresql import UUID

class BaseModelMixin:
    """
    SQLAlchemy Mixin that provides common fields:
    - id: UUID primary key (auto-generated)
    - created_at: Timezone-aware timestamp of creation
    - updated_at: Timezone-aware timestamp of last update (auto-updating)
    """
    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    created_at = db.Column(db.DateTime(timezone=True), default=db.func.now(), nullable=False)
    updated_at = db.Column(
        db.DateTime(timezone=True), 
        default=db.func.now(), 
        onupdate=db.func.now(), 
        nullable=False
    )
