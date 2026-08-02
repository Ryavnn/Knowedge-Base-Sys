import logging
from elasticsearch import Elasticsearch
from elasticsearch.helpers import bulk
from app.models.article import Article, ArticleStatus
from flask import current_app

logger = logging.getLogger(__name__)

class ElasticsearchService:
    """Service to handle indexing and searching articles in Elasticsearch."""

    @staticmethod
    def get_client() -> Elasticsearch:
        url      = current_app.config.get("ELASTICSEARCH_URL", "http://localhost:9200")
        username = current_app.config.get("ELASTICSEARCH_USERNAME")
        password = current_app.config.get("ELASTICSEARCH_PASSWORD")

        kwargs = {"hosts": [url]}

        if username and password:
            kwargs["basic_auth"] = (username, password)

        return Elasticsearch(**kwargs)

    @staticmethod
    def initialize_index():
        """Creates the index with specific mappings if it does not exist."""
        es = ElasticsearchService.get_client()
        index_name = current_app.config.get("ELASTICSEARCH_INDEX", "knowledge_base_articles")

        if not es.indices.exists(index=index_name):
            mappings = {
                "mappings": {
                    "properties": {
                        "article_id": {"type": "keyword"},
                        "title": {"type": "text", "analyzer": "standard"},
                        "slug": {"type": "keyword"},
                        "summary": {"type": "text"},
                        "content": {"type": "text"},
                        "author_name": {"type": "keyword"},
                        "article_type": {"type": "keyword"},
                        "published_at": {"type": "date"}
                    }
                }
            }
            es.indices.create(index=index_name, body=mappings)
            logger.info(f"Created Elasticsearch index: {index_name}")
        else:
            logger.info(f"Elasticsearch index '{index_name}' already exists.")

    @staticmethod
    def sync_published_articles(articles):
        """
        Batch uploads a list of Article models to Elasticsearch.
        Only syncs published articles.
        """
        if not articles:
            return 0

        es = ElasticsearchService.get_client()
        index_name = current_app.config.get("ELASTICSEARCH_INDEX", "knowledge_base_articles")

        actions = []
        for article in articles:
            if article.status != ArticleStatus.PUBLISHED:
                continue

            doc = {
                "_index": index_name,
                "_id": str(article.id), # Use article UUID as ES Document ID to handle upserts natively
                "_source": {
                    "article_id": str(article.id),
                    "title": article.title,
                    "slug": article.slug,
                    "summary": article.summary,
                    "content": article.content,
                    "author_name": article.author.full_name if article.author else "Unknown",
                    "article_type": article.article_type.value if hasattr(article.article_type, 'value') else article.article_type,
                    "published_at": article.published_at.isoformat() if article.published_at else None
                }
            }
            actions.append(doc)

        if actions:
            success, _ = bulk(es, actions, refresh=True)
            logger.info(f"Successfully synced {success} articles to Elasticsearch.")
            return success
        return 0

    @staticmethod
    def search(query: str, size: int = 10):
        """
        Performs a lexical full-text search in Elasticsearch.
        Returns matching hits with highlighted snippets.
        """
        es = ElasticsearchService.get_client()
        index_name = current_app.config.get("ELASTICSEARCH_INDEX", "knowledge_base_articles")

        search_body = {
            "query": {
                "multi_match": {
                    "query": query,
                    "fields": ["title^3", "summary^2", "content"], # Boost title and summary
                    "fuzziness": "AUTO" # Enable typo tolerance
                }
            },
            "highlight": {
                "fields": {
                    "content": {"pre_tags": ["<mark>"], "post_tags": ["</mark>"]},
                    "summary": {"pre_tags": ["<mark>"], "post_tags": ["</mark>"]}
                }
            },
            "size": size
        }

        try:
            response = es.search(index=index_name, body=search_body)
            return response["hits"]["hits"]
        except Exception as e:
            logger.error(f"Elasticsearch search failed: {e}")
            return []
