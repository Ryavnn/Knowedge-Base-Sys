from app import create_app
from app.extensions import db
from app.models.article import Article, ArticleStatus
from app.services.elasticsearch_service import ElasticsearchService

app = create_app()

with app.app_context():
    print("Initializing Elasticsearch Index...")
    ElasticsearchService.initialize_index()
    
    print("Fetching all published articles from Postgres...")
    articles = Article.query.filter_by(status=ArticleStatus.PUBLISHED).all()
    
    if articles:
        print(f"Found {len(articles)} published articles. Syncing...")
        synced = ElasticsearchService.sync_published_articles(articles)
        print(f"Successfully synced {synced} articles to Elasticsearch!")
    else:
        print("No published articles found in the database to sync.")
