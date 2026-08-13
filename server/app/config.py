import os
from datetime import timedelta
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

class Config:
    """Base Configuration Class containing settings shared across environments."""
    # General app settings
    SECRET_KEY = os.environ.get("SECRET_KEY", "super-secret-key-change-in-production")
    
    # Database configuration
    # Railway (and Heroku) supply postgres:// but SQLAlchemy 1.4+ requires postgresql://
    _db_url = os.environ.get("DATABASE_URL", "")
    SQLALCHEMY_DATABASE_URI = _db_url.replace("postgres://", "postgresql://", 1) if _db_url else None
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # CORS Configuration
    _cors_raw = os.environ.get("CORS_ORIGINS", "*")
    CORS_ORIGINS = "*" if _cors_raw.strip() == "*" else [o.strip() for o in _cors_raw.split(",") if o.strip()]

    
    # JWT Configuration
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(seconds=int(os.environ.get("JWT_ACCESS_TOKEN_EXPIRES", 28800)))
    
    # Gemini API Configuration (used for text generation)
    GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
    GEMINI_EMBEDDING_MODEL = os.environ.get("GEMINI_EMBEDDING_MODEL", "models/text-embedding-004")
    GEMINI_GENERATION_MODEL = os.environ.get("GEMINI_GENERATION_MODEL", "gemini-1.5-pro")

    # OpenRouter API Configuration (used for embeddings and generation via RAG pipeline)
    OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY")
    OPENROUTER_EMBEDDING_MODEL = os.environ.get("OPENROUTER_EMBEDDING_MODEL", "nvidia/nemotron-3-embed-1b:free")
    OPENROUTER_GENERATION_MODEL = os.environ.get("OPENROUTER_GENERATION_MODEL", "google/gemma-4-26b-a4b-it:free")
    
    # SMTP Configuration
    MAIL_SERVER = os.environ.get("MAIL_SERVER", "smtp.gmail.com")
    MAIL_PORT = int(os.environ.get("MAIL_PORT", 587))
    MAIL_USERNAME = os.environ.get("MAIL_USERNAME")
    MAIL_PASSWORD = os.environ.get("MAIL_PASSWORD")
    MAIL_USE_TLS = os.environ.get("MAIL_USE_TLS", "True").lower() in ("true", "1", "yes")
    MAIL_USE_SSL = os.environ.get("MAIL_USE_SSL", "False").lower() in ("true", "1", "yes")
    
    # RAG Settings
    RAG_SIMILARITY_THRESHOLD = float(os.environ.get("RAG_SIMILARITY_THRESHOLD", 0.72))
    RAG_TOP_K = int(os.environ.get("RAG_TOP_K", 8))

    # Chunking Engine Settings (Module 11/12)
    CHUNK_OVERLAP_SIZE   = int(os.environ.get("CHUNK_OVERLAP_SIZE", 150))
    EMBEDDING_DIMENSION  = int(os.environ.get("EMBEDDING_DIMENSION", 2048))

    # Embedding Pipeline Settings (Module 13 – now via OpenRouter)
    EMBEDDING_BATCH_SIZE  = int(os.environ.get("EMBEDDING_BATCH_SIZE", 50))
    EMBEDDING_TIMEOUT     = int(os.environ.get("EMBEDDING_TIMEOUT", 30))
    EMBEDDING_MAX_RETRIES = int(os.environ.get("EMBEDDING_MAX_RETRIES", 3))


    
    # User Session Settings
    MAX_CONCURRENT_SESSIONS = int(os.environ.get("MAX_CONCURRENT_SESSIONS", 3))

    # Cloudinary Configuration
    CLOUDINARY_CLOUD_NAME = os.environ.get("CLOUDINARY_CLOUD_NAME")
    CLOUDINARY_API_KEY = os.environ.get("CLOUDINARY_API_KEY")
    CLOUDINARY_API_SECRET = os.environ.get("CLOUDINARY_API_SECRET")

    # Media / File Upload Settings
    UPLOAD_FOLDER = os.environ.get(
        "UPLOAD_FOLDER",
        os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "uploads")
    )
    # Flask hard-limit on request body size (25 MB to give some headroom above the 20 MB app limit)
    MAX_CONTENT_LENGTH = 25 * 1024 * 1024

    # Elasticsearch Settings
    ELASTICSEARCH_URL      = os.environ.get("ELASTICSEARCH_URL", "http://localhost:9200")
    ELASTICSEARCH_USERNAME = os.environ.get("ELASTICSEARCH_USERNAME")
    ELASTICSEARCH_PASSWORD = os.environ.get("ELASTICSEARCH_PASSWORD")
    ELASTICSEARCH_INDEX    = os.environ.get("ELASTICSEARCH_INDEX", "knowledge_base_articles")

class DevelopmentConfig(Config):
    """Development configuration subclass."""
    DEBUG = True
    FLASK_ENV = "development"

class TestingConfig(Config):
    """Testing configuration subclass."""
    TESTING = True
    DEBUG = True
    # Use SQLite for testing if no test database is provided
    SQLALCHEMY_DATABASE_URI = os.environ.get("TEST_DATABASE_URL", "sqlite:///:memory:")
    JWT_SECRET_KEY = "testing-secret-key"
    RAG_SIMILARITY_THRESHOLD = 0.5
    RAG_TOP_K = 3
    # Isolate uploaded files to a temp directory during test runs
    UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "test_uploads")

class ProductionConfig(Config):
    """Production configuration subclass."""
    DEBUG = False
    TESTING = False
    FLASK_ENV = "production"
    
    # Production safeguards
    @classmethod
    def init_app(cls, app):
        # Enforce environment checks or configurations here
        pass

# Mapping of environment names to config classes
config_by_name = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
    "default": DevelopmentConfig
}
