import logging
import sys
import os

# Ensure the root directory of the application is in the python path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from app.services.media_service import MediaService

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(levelname)s: %(message)s')
logger = logging.getLogger(__name__)

def run_cleanup():
    """
    Run the media cleanup job to remove expired temporary media assets.
    """
    logger.info("Starting media cleanup job...")
    app = create_app()
    with app.app_context():
        try:
            result = MediaService.cleanup_expired_media()
            logger.info("Media cleanup job finished successfully. %s", result.get("message"))
        except Exception as e:
            logger.error("Media cleanup job failed: %s", e)
            sys.exit(1)

if __name__ == "__main__":
    run_cleanup()
