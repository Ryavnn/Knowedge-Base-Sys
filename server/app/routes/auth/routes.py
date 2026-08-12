from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity

from app.services.auth_service import AuthService
from app.exceptions import ApiException, ValidationError

auth_bp = Blueprint("auth", __name__)

@auth_bp.errorhandler(ApiException)
def handle_api_exception(error: ApiException):
    """
    Global error handler for custom API exceptions.
    """
    response = jsonify(error.to_dict())
    response.status_code = error.status_code
    return response

@auth_bp.route("/register", methods=["POST"])
def register():
    """
    Endpoint for viewer registration.
    """
    data = request.get_json() or {}
    
    full_name = data.get("full_name")
    email = data.get("email")
    password = data.get("password")


    result = AuthService.register_viewer(
        full_name=full_name,
        email=email,
        password=password
    )

    return jsonify(result), 201

from app.extensions import limiter

@auth_bp.route("/login", methods=["POST"])
@limiter.limit("5 per minute")
def login():
    """
    Endpoint for user authentication (Login).
    """
    data = request.get_json() or {}
    
    email = data.get("email")
    password = data.get("password")


    ip_address = request.remote_addr
    user_agent = request.headers.get("User-Agent")


    result = AuthService.login(
        email=email,
        password=password,
        ip_address=ip_address,
        user_agent=user_agent
    )

    return jsonify(result), 200

@auth_bp.route("/forgot-password", methods=["POST"])
@limiter.limit("3 per minute")
def forgot_password():
    """
    Endpoint for requesting a password reset link.
    """
    data = request.get_json() or {}
    email = data.get("email")
    
    if not email:
        return jsonify({"message": "Email is required"}), 400
        
    frontend_url = request.headers.get("Origin", "http://localhost:5173")
    
    result = AuthService.request_password_reset(email=email, frontend_url=frontend_url)
    return jsonify(result), 200

@auth_bp.route("/reset-password", methods=["POST"])
@limiter.limit("5 per minute")
def reset_password():
    """
    Endpoint for resetting a password using a token.
    """
    data = request.get_json() or {}
    token = data.get("token")
    new_password = data.get("password")
    
    if not token or not new_password:
        return jsonify({"message": "Token and new password are required"}), 400
        
    result = AuthService.reset_password(token=token, new_password=new_password)
    return jsonify(result), 200

@auth_bp.route("/logout", methods=["POST"])
@jwt_required()
def logout():
    """
    Endpoint for user logout (session revocation).
    """
    jwt_claims = get_jwt()
    jti = jwt_claims.get("jti")

    result = AuthService.logout(jti=jti)

    return jsonify(result), 200

@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    """
    Endpoint for fetching the current authenticated user's profile.
    """
    user_id = get_jwt_identity()
    
    result = AuthService.get_current_user(user_id=user_id)

    return jsonify(result), 200
