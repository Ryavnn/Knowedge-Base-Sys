import sys
from flask import Flask
from app.__init__ import create_app
from app.extensions import db
from app.services.rag_service import _get_embedding_client
from sqlalchemy import text

app = create_app()
with app.app_context():
    client = _get_embedding_client()
    qvec = client.embed_query("How do I register a new patient?")
    
    sql = text("""
        SELECT
            ac.chunk_text,
            1 - (ac.embedding <=> CAST(:qvec AS vector)) AS similarity
        FROM article_chunks ac
        WHERE ac.embedding IS NOT NULL
        ORDER BY ac.embedding <=> CAST(:qvec AS vector)
        LIMIT 5
    """)
    rows = db.session.execute(sql, {"qvec": str(qvec)}).fetchall()
    for r in rows:
        print(f"Similarity: {r.similarity}")
        print(f"Text: {r.chunk_text[:100]}")
        print("---")
