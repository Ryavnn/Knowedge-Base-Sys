from flask import Blueprint, jsonify

editor_bp = Blueprint("editor", __name__)

@editor_bp.route("/articles", methods=["GET"])
def list_editor_articles():
    """Editor's own articles with status and stale flags"""
    return jsonify({"message": "Not implemented yet"}), 501

@editor_bp.route("/metrics", methods=["GET"])
def get_editor_metrics():
    """Editor's own content performance metrics"""
    return jsonify({"message": "Not implemented yet"}), 501
