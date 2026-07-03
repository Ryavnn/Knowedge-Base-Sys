from flask import Blueprint, jsonify

admin_bp = Blueprint("admin", __name__)

@admin_bp.route("/users", methods=["GET"])
def list_users():
    """List all users"""
    return jsonify({"message": "Not implemented yet"}), 501

@admin_bp.route("/users", methods=["POST"])
def create_editor_account():
    """Create Editor account"""
    return jsonify({"message": "Not implemented yet"}), 501

@admin_bp.route("/users/<uuid:id>", methods=["PATCH"])
def toggle_user_active(id):
    """Deactivate / reactivate user"""
    return jsonify({"message": "Not implemented yet"}), 501

@admin_bp.route("/sessions/<uuid:user_id>/revoke", methods=["POST"])
def revoke_user_sessions(user_id):
    """Force-logout a user (revoke all sessions)"""
    return jsonify({"message": "Not implemented yet"}), 501

@admin_bp.route("/api-keys", methods=["GET"])
def list_api_keys():
    """List all widget API keys"""
    return jsonify({"message": "Not implemented yet"}), 501

@admin_bp.route("/api-keys", methods=["POST"])
def create_api_key():
    """Create new API key for a widget system"""
    return jsonify({"message": "Not implemented yet"}), 501

@admin_bp.route("/api-keys/<uuid:id>", methods=["DELETE"])
def deactivate_api_key(id):
    """Deactivate API key"""
    return jsonify({"message": "Not implemented yet"}), 501

@admin_bp.route("/metrics/overview", methods=["GET"])
def metrics_overview():
    """System-wide dashboard metrics"""
    return jsonify({"message": "Not implemented yet"}), 501

@admin_bp.route("/metrics/search-trends", methods=["GET"])
def metrics_search_trends():
    """Top queries and zero-result queries"""
    return jsonify({"message": "Not implemented yet"}), 501

@admin_bp.route("/metrics/feedback", methods=["GET"])
def metrics_feedback():
    """Aggregated feedback and ratings"""
    return jsonify({"message": "Not implemented yet"}), 501

@admin_bp.route("/metrics/stale", methods=["GET"])
def metrics_stale():
    """List all articles past 180-day review deadline"""
    return jsonify({"message": "Not implemented yet"}), 501
