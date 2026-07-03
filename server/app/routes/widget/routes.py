from flask import Blueprint, jsonify

widget_bp = Blueprint("widget", __name__)

@widget_bp.route("/chat", methods=["POST"])
def widget_chat():
    """Widget chatbot query endpoint"""
    return jsonify({"message": "Not implemented yet"}), 501

@widget_bp.route("/feedback", methods=["POST"])
def widget_feedback():
    """Submit feedback from widget"""
    return jsonify({"message": "Not implemented yet"}), 501

@widget_bp.route("/articles/<string:slug>", methods=["GET"])
def widget_article(slug):
    """Fetch published article for widget display"""
    return jsonify({"message": "Not implemented yet"}), 501
