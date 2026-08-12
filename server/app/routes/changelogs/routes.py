from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.routes.changelogs import changelogs_bp
from app.services.changelog_service import ChangelogService
from app.models.user import User, UserRole

def _require_admin():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user or user.role != UserRole.ADMIN:
        return jsonify({"error": "Admin privileges required"}), 403
    return None

@changelogs_bp.route("", methods=["GET"], strict_slashes=False)
@changelogs_bp.route("/", methods=["GET"], strict_slashes=False)
def get_changelogs():
    product_id = request.args.get("product_id")
    try:
        changelogs = ChangelogService.get_changelogs(product_id)
        return jsonify(changelogs), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@changelogs_bp.route("", methods=["POST"], strict_slashes=False)
@changelogs_bp.route("/", methods=["POST"], strict_slashes=False)
@jwt_required()
def create_changelog():
    err = _require_admin()
    if err: return err

    data = request.get_json() or {}
    try:
        changelog = ChangelogService.create_changelog(
            product_id=data.get("product_id"),
            version=data.get("version"),
            title=data.get("title"),
            description=data.get("description"),
            improvements=data.get("improvements", []),
            fixes=data.get("fixes", []),
            breaking_changes=data.get("breaking_changes", []),
            published_at=data.get("published_at")
        )
        return jsonify(changelog), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@changelogs_bp.route("/<uuid:changelog_id>", methods=["PUT"])
@jwt_required()
def update_changelog(changelog_id):
    err = _require_admin()
    if err: return err

    data = request.get_json() or {}
    try:
        changelog = ChangelogService.update_changelog(str(changelog_id), data)
        return jsonify(changelog), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@changelogs_bp.route("/<uuid:changelog_id>", methods=["DELETE"])
@jwt_required()
def delete_changelog(changelog_id):
    err = _require_admin()
    if err: return err

    try:
        ChangelogService.delete_changelog(str(changelog_id))
        return "", 204
    except Exception as e:
        return jsonify({"error": str(e)}), 400
