from functools import wraps
from flask import jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt

def role_required(*roles):
    """
    Decorator to restrict access to users with specific roles.
    Must be used in conjunction with a valid JWT token.
    
    Usage:
        @app.route('/some-route')
        @role_required('admin', 'editor')
        def some_route():
            ...
    """
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            # Verify JWT exists in the request context
            verify_jwt_in_request()
            claims = get_jwt()
            user_role = claims.get("role")
            
            if user_role not in roles:
                return jsonify({"message": "Permission denied. Insufficient role."}), 403
                
            return f(*args, **kwargs)
        return decorated_function
    return decorator

def admin_required(f):
    """
    Decorator to restrict access to ADMIN users only.
    """
    @wraps(f)
    def decorated_function(*args, **kwargs):
        verify_jwt_in_request()
        claims = get_jwt()
        user_role = claims.get("role")
        
        if user_role != "admin":
            return jsonify({"message": "Permission denied. Admin role required."}), 403
            
        return f(*args, **kwargs)
    return decorated_function

def editor_required(f):
    """
    Decorator to restrict access to EDITOR users only.
    """
    @wraps(f)
    def decorated_function(*args, **kwargs):
        verify_jwt_in_request()
        claims = get_jwt()
        user_role = claims.get("role")
        
        if user_role != "editor":
            return jsonify({"message": "Permission denied. Editor role required."}), 403
            
        return f(*args, **kwargs)
    return decorated_function
