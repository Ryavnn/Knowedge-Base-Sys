from flask import Blueprint, jsonify

categories_bp = Blueprint("categories", __name__)

@categories_bp.route("", methods=["GET"])
def list_categories():
    """List all categories (with article counts)"""
    return jsonify({"message": "Not implemented yet"}), 501

@categories_bp.route("", methods=["POST"])
def create_category():
    """Create category"""
    return jsonify({"message": "Not implemented yet"}), 501
