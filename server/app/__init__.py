import os
import logging
from logging.config import dictConfig
from flask import Flask
from dotenv import load_dotenv

# Import extension instances
from app.extensions import db, migrate, jwt, cors, limiter
# Import config maps
from app.config import config_by_name

# Configure logging structure
dictConfig({
    'version': 1,
    'formatters': {
        'default': {
            'format': '[%(asctime)s] %(levelname)s in %(module)s: %(message)s',
        }
    },
    'handlers': {
        'wsgi': {
            'class': 'logging.StreamHandler',
            'stream': 'ext://sys.stderr',
            'formatter': 'default'
        }
    },
    'root': {
        'level': 'INFO',
        'handlers': ['wsgi']
    }
})

def create_app(config_name=None):
    """
    Application Factory Pattern for creating a Flask app instance.
    """
    # Load environment variables from .env
    load_dotenv()
    
    app = Flask(__name__)
    
    # Determine config context
    if not config_name:
        config_name = os.environ.get("FLASK_ENV", "development")
        
    app.config.from_object(config_by_name.get(config_name, config_by_name["default"]))
    
    # Initialize Cloudinary
    import cloudinary
    if app.config.get("CLOUDINARY_CLOUD_NAME") and app.config.get("CLOUDINARY_API_KEY") and app.config.get("CLOUDINARY_API_SECRET"):
        cloudinary.config(
            cloud_name=app.config.get("CLOUDINARY_CLOUD_NAME"),
            api_key=app.config.get("CLOUDINARY_API_KEY"),
            api_secret=app.config.get("CLOUDINARY_API_SECRET"),
            secure=True
        )
    
    # Initialize Flask extensions
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    
    # Configure JWT loaders
    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(jwt_header, jwt_payload):
        from app.models.session import Session
        jti = jwt_payload["jti"]
        session = Session.query.filter_by(jwt_jti=jti).first()
        return session is None or session.is_revoked

    @jwt.user_lookup_loader
    def user_lookup_callback(_jwt_header, jwt_data):
        import uuid
        from app.models.user import User
        identity = jwt_data["sub"]
        try:
            uuid_identity = uuid.UUID(identity) if isinstance(identity, str) else identity
        except (ValueError, TypeError):
            return None
        user = User.query.filter_by(id=uuid_identity).first()
        if user and not user.is_active:
            return None
        return user


    
    # ── CORS: manual implementation (flask-cors dropped silently with credentials+wildcard) ──
    from flask import request as _req, make_response as _make_resp

    _allowed_origins = app.config.get("CORS_ORIGINS", "*")

    @app.after_request
    def apply_cors(response):
        origin = _req.headers.get("Origin")
        if not origin:
            return response
        # Allow any origin when wildcard configured, else check the list
        if _allowed_origins == "*" or (
            isinstance(_allowed_origins, list) and origin in _allowed_origins
        ):
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
            response.headers["Access-Control-Expose-Headers"] = "Authorization"
            response.headers["Vary"] = "Origin"
        return response

    @app.before_request
    def handle_options():
        """Short-circuit OPTIONS preflight — after_request will add CORS headers."""
        if _req.method == "OPTIONS":
            return _make_resp("", 200)

 
    # Configure rate limiter (Limiter)
    limiter.init_app(app)
    
    # Run system bootstrap
    with app.app_context():
        from app.services.bootstrap_service import initialize_system
        try:
            initialize_system()
        except RuntimeError as e:
            # Re-raise runtime errors (like missing admin credentials when no admin exists) to prevent startup
            raise e
        except Exception as e:
            logging.error(f"Unexpected error during system bootstrap: {e}")
    
    # Register blueprints under /api/v1/ prefix
    from app.routes.auth import auth_bp
    from app.routes.articles import articles_bp
    from app.routes.categories import categories_bp
    from app.routes.tags import tags_bp
    from app.routes.chat import chat_bp
    from app.routes.widget import widget_bp
    from app.routes.admin import admin_bp
    from app.routes.editor import editor_bp
    from app.routes.products import products_bp
    from app.routes.feedback import feedback_bp
    from app.routes.changelogs import changelogs_bp
    
    app.register_blueprint(auth_bp, url_prefix="/api/v1/auth")
    app.register_blueprint(articles_bp, url_prefix="/api/v1/articles")
    app.register_blueprint(categories_bp, url_prefix="/api/v1/categories")
    app.register_blueprint(tags_bp, url_prefix="/api/v1/tags")
    app.register_blueprint(chat_bp, url_prefix="/api/v1/chat")
    app.register_blueprint(widget_bp, url_prefix="/api/v1/widget")
    app.register_blueprint(admin_bp, url_prefix="/api/v1/admin")
    app.register_blueprint(editor_bp, url_prefix="/api/v1/editor")
    app.register_blueprint(products_bp)
    app.register_blueprint(feedback_bp, url_prefix="/api/v1/feedback")
    app.register_blueprint(changelogs_bp, url_prefix="/api/v1/changelogs")

    # ── APScheduler: background embedding retry job (Module 13) ──────────
    if not app.config.get("TESTING"):
        try:
            from apscheduler.schedulers.background import BackgroundScheduler
            from jobs.retry_failed_embeddings import retry_failed_embeddings

            scheduler = BackgroundScheduler(daemon=True)
            scheduler.add_job(
                func=retry_failed_embeddings,
                args=[app],
                trigger="interval",
                hours=1,
                id="retry_failed_embeddings",
                replace_existing=True,
                misfire_grace_time=300,
            )
            scheduler.start()
            logging.info("APScheduler: retry_failed_embeddings job registered (every 1 hour).")
        except Exception as sched_exc:
            logging.warning("APScheduler could not start: %s", sched_exc)

    # ── APScheduler: Elasticsearch Batch Sync Job ──────────
    if not app.config.get("TESTING"):
        try:
            from apscheduler.schedulers.background import BackgroundScheduler
            from app.jobs.es_sync import sync_articles_to_elasticsearch
            
            scheduler = BackgroundScheduler(daemon=True)
            scheduler.add_job(
                func=sync_articles_to_elasticsearch,
                args=[app],
                trigger="interval",
                minutes=5,
                id="sync_articles_to_elasticsearch",
                replace_existing=True,
                misfire_grace_time=60,
            )
            scheduler.start()
            logging.info("APScheduler: Elasticsearch sync job registered (every 5 minutes).")
        except Exception as sched_exc:
            logging.warning("APScheduler for Elasticsearch could not start: %s", sched_exc)

    # ── Health check endpoint (used by Railway/Render deploy checks) ──────
    from flask import jsonify
    from sqlalchemy import text as sa_text

    @app.route("/health")
    def health():
        try:
            db.session.execute(sa_text("SELECT 1"))
            return jsonify({"status": "ok"}), 200
        except Exception as exc:
            return jsonify({"status": "error", "detail": str(exc)}), 503

    logging.info(f"Flask Application initialized with config mode: {config_name}")

    return app

