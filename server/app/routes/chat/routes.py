from flask import Blueprint, jsonify

chat_bp = Blueprint("chat", __name__)

@chat_bp.route("/query", methods=["POST"])
def query_chatbot():
    """Submit query to RAG chatbot (internal users)"""
    return jsonify({"message": "Not implemented yet"}), 501

@chat_bp.route("/history/<string:session_id>", methods=["GET"])
def get_chat_history(session_id):
    """Retrieve chat session history"""
    return jsonify({"message": "Not implemented yet"}), 501
