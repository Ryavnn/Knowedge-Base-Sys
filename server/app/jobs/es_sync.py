import logging
from datetime import datetime, timedelta, timezone
from app.models.article import Article, ArticleStatus
from app.services.elasticsearch_service import ElasticsearchService
from app.extensions import db

logger = logging.getLogger(__name__)

def sync_articles_to_elasticsearch(app):
    """
    APScheduler job to batch sync published articles to Elasticsearch.
    It looks for articles updated in the last 10 minutes to ensure eventual consistency.
    """
    with app.app_context():
        try:
            # Initialize index if it doesn't exist
            ElasticsearchService.initialize_index()

            # Time window: updated in the last 15 minutes (to overlap and prevent missed syncs)
            time_threshold = datetime.now(timezone.utc) - timedelta(minutes=15)

            # Fetch published articles updated recently
            articles_to_sync = Article.query.filter(
                Article.status == ArticleStatus.PUBLISHED,
                Article.updated_at >= time_threshold
            ).all()

            if not articles_to_sync:
                logger.info("ES Sync Job: No new or updated published articles to sync.")
                return

            logger.info(f"ES Sync Job: Found {len(articles_to_sync)} articles to sync.")
            synced_count = ElasticsearchService.sync_published_articles(articles_to_sync)
            logger.info(f"ES Sync Job: Successfully synced {synced_count} articles.")

        except Exception as e:
            logger.error(f"ES Sync Job failed: {e}")
