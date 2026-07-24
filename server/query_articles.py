import sys
import os
sys.path.append("/home/ryan/Desktop/Knowedge-Base-Sys/server")
from app import create_app, db
from app.models.article import Article

app = create_app()
with app.app_context():
    articles = Article.query.all()
    for a in articles:
        print(f"ID: {a.id}, Title: {a.title}, CategoryID: {a.category_id}")
