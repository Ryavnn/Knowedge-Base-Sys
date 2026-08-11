import os
from app import create_app

# Load config profile from environment
config_name = os.environ.get("FLASK_ENV", "development")
app = create_app(config_name)

if __name__ == "__main__":
    # Defaulting host to 0.0.0.0 for containerized friendliness
    host = os.environ.get("FLASK_RUN_HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", os.environ.get("FLASK_RUN_PORT", 5000)))
    debug = app.config.get("DEBUG", False)
    
    app.run(host=host, port=port, debug=debug)
