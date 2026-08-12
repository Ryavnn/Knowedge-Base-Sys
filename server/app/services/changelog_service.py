from typing import List, Optional
from datetime import datetime
from app.extensions import db
from app.models.changelog import Changelog, ChangelogCategory
from app.exceptions import ValidationError, NotFoundError

class ChangelogService:
    @staticmethod
    def get_changelogs(category: Optional[str] = None) -> List[dict]:
        query = Changelog.query.order_by(Changelog.published_at.desc())
        if category:
            try:
                cat_enum = ChangelogCategory(category)
                query = query.filter(Changelog.category == cat_enum)
            except ValueError:
                raise ValidationError(f"Invalid category: {category}")
        changelogs = query.all()
        return [c.to_dict() for c in changelogs]

    @staticmethod
    def create_changelog(version: str, title: str, description: str, category: str, published_at: Optional[str] = None) -> dict:
        if not version or not title:
            raise ValidationError("Version and title are required")
        
        try:
            cat_enum = ChangelogCategory(category)
        except ValueError:
            raise ValidationError(f"Invalid category: {category}")

        changelog = Changelog(
            version=version,
            title=title,
            description=description,
            category=cat_enum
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

        if "version" in data:
            changelog.version = data["version"]
        if "title" in data:
            changelog.title = data["title"]
        if "description" in data:
            changelog.description = data["description"]
        if "category" in data:
            try:
                changelog.category = ChangelogCategory(data["category"])
            except ValueError:
                raise ValidationError(f"Invalid category: {data['category']}")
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
