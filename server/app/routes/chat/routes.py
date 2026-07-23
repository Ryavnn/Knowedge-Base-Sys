from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from app.services.chat_service import ChatService

chat_bp = Blueprint("chat", __name__)

@chat_bp.route("/query", methods=["POST"])
@jwt_required()
def query_chatbot():
    """Submit query to RAG chatbot (internal users)"""
    data = request.get_json(silent=True) or {}
    query = data.get("query", "").strip()
    session_id = data.get("session_id")
    type_filter = data.get("type_filter")

    if not query:
        return jsonify({"message": "Query parameter 'query' is required."}), 400

    chat_service = ChatService()
    result = chat_service.process_query(query, session_id=session_id, type_filter=type_filter)
    return jsonify(result), 200

@chat_bp.route("/history/<string:session_id>", methods=["GET"])
@jwt_required()
def get_chat_history(session_id):
    """Retrieve chat session history"""
    return jsonify({"message": "Session history not implemented yet"}), 501

