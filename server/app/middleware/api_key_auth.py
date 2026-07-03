from functools import wraps
from flask import request, jsonify

def api_key_required(f):
    """
    Decorator to validate static widget API keys via X-API-Key header.
    
    Usage:
        @app.route('/widget/chat')
        @api_key_required
        def widget_chat():
            ...
    """
    @wraps(f)
    def decorated_function(*args, **kwargs):
        api_key = request.headers.get("X-API-Key")
        if not api_key:
            return jsonify({"message": "Forbidden. X-API-Key header is missing."}), 403
            
        # Placeholder for validation logic (e.g. hashing incoming key and querying DB)
        # To be implemented in Day 2
        
        return f(*args, **kwargs)
    return decorated_function
