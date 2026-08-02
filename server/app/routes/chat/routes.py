"""
routes/chat/routes.py
----------------------
Chat session management endpoints for authenticated users.
Persists conversations in the database tied to the logged-in user.

Endpoints
---------
GET    /api/v1/chat/sessions                          – List user's chat sessions
POST   /api/v1/chat/sessions                          – Create new session
GET    /api/v1/chat/sessions/<id>/messages             – Load session messages
POST   /api/v1/chat/sessions/<id>/messages             – Send message + get AI reply
DELETE /api/v1/chat/sessions/<id>                      – Delete session
PATCH  /api/v1/chat/sessions/<id>                      – Rename session
"""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, current_user

from app.extensions import db
from app.models.chat_session import ChatSession, ChatMessage
from app.services.chat_service import ChatService

chat_bp = Blueprint("chat", __name__)


@chat_bp.route("/sessions", methods=["GET"])
@jwt_required()
def list_sessions():
    """List all chat sessions for the current user, newest first."""
    sessions = (
        ChatSession.query
        .filter_by(user_id=current_user.id)
        .order_by(ChatSession.updated_at.desc())
        .all()
    )
    return jsonify({"sessions": [s.to_dict() for s in sessions]}), 200


@chat_bp.route("/sessions", methods=["POST"])
@jwt_required()
def create_session():
    """Create a new chat session."""
    data = request.get_json(silent=True) or {}
    title = data.get("title", "New Chat")

    session = ChatSession(user_id=current_user.id, title=title)
    db.session.add(session)
    db.session.commit()

    return jsonify(session.to_dict()), 201


@chat_bp.route("/sessions/<uuid:session_id>/messages", methods=["GET"])
@jwt_required()
def get_messages(session_id):
    """Get all messages for a chat session."""
    session = ChatSession.query.filter_by(id=session_id).first()
    if not session:
        return jsonify({"message": "Session not found."}), 404
    if str(session.user_id) != str(current_user.id):
        return jsonify({"message": "Access denied."}), 403

    messages = session.messages.order_by(ChatMessage.created_at.asc()).all()
    return jsonify({"messages": [m.to_dict() for m in messages]}), 200


@chat_bp.route("/sessions/<uuid:session_id>/messages", methods=["POST"])
@jwt_required()
def send_message(session_id):
    """
    Send a user message and get the AI response.
    Both messages are persisted to the database.
    """
    session = ChatSession.query.filter_by(id=session_id).first()
    if not session:
        return jsonify({"message": "Session not found."}), 404
    if str(session.user_id) != str(current_user.id):
        return jsonify({"message": "Access denied."}), 403

    data = request.get_json(silent=True) or {}
    content = data.get("content", "").strip()
    if not content:
        return jsonify({"message": "Message content is required."}), 400

    # Save the user message
    user_msg = ChatMessage(session_id=session.id, role="user", content=content)
    db.session.add(user_msg)
    db.session.flush()

    # Auto-title from first user message
    if session.title == "New Chat":
        session.title = content[:50] + ("…" if len(content) > 50 else "")

    # Build history from existing messages
    existing = session.messages.order_by(ChatMessage.created_at.asc()).all()
    history = [{"role": m.role, "content": m.content} for m in existing]

    # Process through ChatService
    chat_service = ChatService()
    result = chat_service.process_query(
        query=content,
        session_id=str(session.id),
        history=history,
    )

    # Save the bot response
    bot_msg = ChatMessage(
        session_id=session.id,
        role="assistant",
        content=result.get("answer", ""),
        sources=result.get("sources", []),
        mode=result.get("mode", "plain"),
        steps=result.get("steps", []),
    )
    db.session.add(bot_msg)
    db.session.commit()

    return jsonify(bot_msg.to_dict()), 201


@chat_bp.route("/sessions/<uuid:session_id>", methods=["DELETE"])
@jwt_required()
def delete_session(session_id):
    """Delete a chat session and all its messages."""
    session = ChatSession.query.filter_by(id=session_id).first()
    if not session:
        return jsonify({"message": "Session not found."}), 404
    if str(session.user_id) != str(current_user.id):
        return jsonify({"message": "Access denied."}), 403

    db.session.delete(session)
    db.session.commit()
    return jsonify({"message": "Session deleted."}), 200


@chat_bp.route("/sessions/<uuid:session_id>", methods=["PATCH"])
@jwt_required()
def update_session(session_id):
    """Rename a chat session."""
    session = ChatSession.query.filter_by(id=session_id).first()
    if not session:
        return jsonify({"message": "Session not found."}), 404
    if str(session.user_id) != str(current_user.id):
        return jsonify({"message": "Access denied."}), 403

    data = request.get_json(silent=True) or {}
    title = data.get("title", "").strip()
    if title:
        session.title = title
        db.session.commit()

    return jsonify(session.to_dict()), 200
