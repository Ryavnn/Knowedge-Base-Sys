from flask import Blueprint, jsonify

tags_bp = Blueprint("tags", __name__)

@tags_bp.route("", methods=["GET"])
def list_tags():
    """List all tags"""
    return jsonify({"message": "Not implemented yet"}), 501

@tags_bp.route("", methods=["POST"])
def create_tag():
    """Create tag"""
    return jsonify({"message": "Not implemented yet"}), 501
