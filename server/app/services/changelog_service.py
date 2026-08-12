from typing import List, Optional
from datetime import datetime
from app.extensions import db
from app.models.changelog import Changelog
from app.exceptions import ValidationError, NotFoundError
import uuid

class ChangelogService:
    @staticmethod
    def get_changelogs(product_id: Optional[str] = None) -> List[dict]:
        query = Changelog.query.order_by(Changelog.published_at.desc())
        if product_id:
            query = query.filter(Changelog.product_id == product_id)
        changelogs = query.all()
        return [c.to_dict() for c in changelogs]

    @staticmethod
    def create_changelog(product_id: str, version: str, title: str, description: str, improvements: list, fixes: list, breaking_changes: list, published_at: Optional[str] = None) -> dict:
        if not product_id or not version or not title:
            raise ValidationError("Product ID, version and title are required")
        
        try:
            uuid.UUID(product_id)
        except ValueError:
            raise ValidationError("Invalid product_id")

        changelog = Changelog(
            product_id=product_id,
            version=version,
            title=title,
            description=description,
            improvements=improvements or [],
            fixes=fixes or [],
            breaking_changes=breaking_changes or []
        )

        if published_at:
            try:
                changelog.published_at = datetime.fromisoformat(published_at.replace("Z", "+00:00"))
            except ValueError:
                raise ValidationError("Invalid published_at format. Use ISO format.")

        db.session.add(changelog)
        db.session.commit()
        return changelog.to_dict()

    @staticmethod
    def update_changelog(changelog_id: str, data: dict) -> dict:
        changelog = Changelog.query.get(changelog_id)
        if not changelog:
            raise NotFoundError("Changelog not found")

        if "product_id" in data:
            changelog.product_id = data["product_id"]
        if "version" in data:
            changelog.version = data["version"]
        if "title" in data:
            changelog.title = data["title"]
        if "description" in data:
            changelog.description = data["description"]
        if "improvements" in data:
            changelog.improvements = data["improvements"]
        if "fixes" in data:
            changelog.fixes = data["fixes"]
        if "breaking_changes" in data:
            changelog.breaking_changes = data["breaking_changes"]
        if "published_at" in data:
            try:
                changelog.published_at = datetime.fromisoformat(data["published_at"].replace("Z", "+00:00"))
            except ValueError:
                raise ValidationError("Invalid published_at format. Use ISO format.")

        db.session.commit()
        return changelog.to_dict()

    @staticmethod
    def delete_changelog(changelog_id: str) -> None:
        changelog = Changelog.query.get(changelog_id)
        if not changelog:
            raise NotFoundError("Changelog not found")
        
        db.session.delete(changelog)
        db.session.commit()
