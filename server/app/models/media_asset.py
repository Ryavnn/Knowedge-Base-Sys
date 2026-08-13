import enum
import uuid
from app.extensions import db
from app.models.base import BaseModelMixin
from sqlalchemy.dialects.postgresql import UUID


class FileType(str, enum.Enum):
    """Supported media asset file types."""
    IMAGE = "image"
    SCREENSHOT = "screenshot"
    GIF = "gif"
    VIDEO = "video"
    PDF = "pdf"
    ATTACHMENT = "attachment"


# Maps MIME type prefixes / exact values to FileType enum values
MIME_TO_FILE_TYPE: dict[str, FileType] = {
    "image/png": FileType.IMAGE,
    "image/jpeg": FileType.IMAGE,
    "image/webp": FileType.IMAGE,
    "image/gif": FileType.GIF,
    "video/mp4": FileType.VIDEO,
    "video/webm": FileType.VIDEO,
    "application/pdf": FileType.PDF,
}


def resolve_file_type(mime_type: str) -> FileType:
    """Infer a FileType from the raw MIME type string."""
    return MIME_TO_FILE_TYPE.get(mime_type, FileType.ATTACHMENT)


class MediaAsset(db.Model, BaseModelMixin):
    """
    MediaAsset – stores metadata for files embedded in article content.

    Workflow
    ────────
    1. Editor uploads an image while writing an article.
    2. The server stores the file and returns a URL.
    3. The rich-text editor embeds that URL inline in the article content.
    4. When the article is saved, the server scans the content for embedded
       URLs and sets article_id on the matching MediaAsset rows.

    Binary files are never stored in PostgreSQL; only filesystem metadata
    is persisted here.
    """
    __tablename__ = "media_assets"

    article_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("articles.id", ondelete="CASCADE"),
        nullable=True,      # NULL until the article containing it is saved
        index=True
    )

    uploaded_by = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True
    )

    # Filesystem metadata
    file_name = db.Column(db.String(512), nullable=False)       # UUID-prefixed stored name
    original_name = db.Column(db.String(512), nullable=False)   # Original upload filename
    file_type = db.Column(
        db.Enum(
            FileType,
            name="media_file_type_enum",
            native_enum=True,
            values_callable=lambda x: [e.value for e in x]
        ),
        nullable=False
    )
    mime_type = db.Column(db.String(127), nullable=False)
    file_size = db.Column(db.BigInteger, nullable=False)         # Bytes
    storage_path = db.Column(db.String(1024), nullable=False)    # Cloudinary public_id
    cloudinary_url = db.Column(db.String(1024), nullable=True)   # Cached secure URL

    # Accessibility
    alt_text = db.Column(db.String(512), nullable=True)

    # Relationships
    article = db.relationship("Article", back_populates="media_assets")
    uploader = db.relationship(
        "User",
        foreign_keys=[uploaded_by],
        backref=db.backref("uploaded_assets", lazy="dynamic")
    )

    def to_dict(self) -> dict:
        """Return a JSON-serialisable representation of this media asset."""
        return {
            "id": str(self.id),
            "article_id": str(self.article_id) if self.article_id else None,
            "uploaded_by": str(self.uploaded_by) if self.uploaded_by else None,
            "file_name": self.file_name,
            "original_name": self.original_name,
            "file_type": (
                self.file_type.value
                if isinstance(self.file_type, FileType)
                else self.file_type
            ),
            "mime_type": self.mime_type,
            "file_size": self.file_size,
            "storage_path": self.storage_path,
            "cloudinary_url": self.cloudinary_url,
            "alt_text": self.alt_text,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
