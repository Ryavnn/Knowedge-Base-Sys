from flask import Blueprint, jsonify, request

from app.services.chat_service import ChatService

widget_bp = Blueprint("widget", __name__)

@widget_bp.route("/chat", methods=["POST"])
def widget_chat():
    """Widget chatbot query endpoint"""
    data = request.get_json(silent=True) or {}
    query = data.get("query", "").strip()
    session_id = data.get("session_id")
    type_filter = data.get("type_filter")
    history = data.get("history", [])

    if not query:
        return jsonify({"message": "Query parameter 'query' is required."}), 400

    chat_service = ChatService()
    result = chat_service.process_query(
        query, session_id=session_id, type_filter=type_filter, history=history
    )
    return jsonify(result), 200


@widget_bp.route("/feedback", methods=["POST"])
def widget_feedback():
    """Submit feedback from widget"""
    return jsonify({"message": "Feedback not implemented yet"}), 501

@widget_bp.route("/articles/<string:slug>", methods=["GET"])
def widget_article(slug):
    """Fetch published article for widget display"""
    return jsonify({"message": "Widget article fetch not implemented yet"}), 501

