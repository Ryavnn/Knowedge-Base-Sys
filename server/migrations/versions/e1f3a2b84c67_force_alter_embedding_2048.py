"""Force alter embedding column to VECTOR(2048) if still at 768

Revision ID: e1f3a2b84c67
Revises: d8e2f1a93b56
Create Date: 2026-08-12 18:00:00.000000

What this migration does:
  Checks the actual current dimension of article_chunks.embedding via
  pg_attribute. If it is still vector(768) (atttypmod = 772, i.e. 768+4),
  it clears all embeddings and alters the column to vector(2048).
  This is safe to re-run; it is a no-op when the column is already 2048.
"""
from alembic import op
import sqlalchemy as sa

revision = 'e1f3a2b84c67'
down_revision = 'd8e2f1a93b56'
branch_labels = None
depends_on = None


def upgrade():
    conn = op.get_bind()

    # pgvector stores dimension as atttypmod = dimension + 4
    result = conn.execute(sa.text("""
        SELECT atttypmod
        FROM pg_attribute
        WHERE attrelid = 'article_chunks'::regclass
          AND attname = 'embedding'
    """)).scalar()

    current_dim = result - 4 if result and result > 0 else None

    if current_dim != 2048:
        print(f"[migrate] embedding column is {current_dim}-dim, altering to 2048...")

        # Drop any vector index first
        conn.execute(sa.text(
            "DROP INDEX IF EXISTS ix_article_chunks_embedding_ivfflat"
        ))
        conn.execute(sa.text(
            "DROP INDEX IF EXISTS ix_article_chunks_embedding_hnsw"
        ))

        # Clear all existing embeddings (incompatible dimensions)
        conn.execute(sa.text(
            "UPDATE article_chunks "
            "SET embedding = NULL, "
            "    embedding_status = 'pending', "
            "    embedded_at = NULL, "
            "    embedding_model = NULL"
        ))

        # Alter the column type
        conn.execute(sa.text(
            "ALTER TABLE article_chunks "
            "ALTER COLUMN embedding TYPE vector(2048) "
            "USING NULL::vector(2048)"
        ))

        print("[migrate] embedding column successfully altered to vector(2048).")
    else:
        print("[migrate] embedding column already at 2048-dim, skipping.")


def downgrade():
    conn = op.get_bind()

    conn.execute(sa.text(
        "DROP INDEX IF EXISTS ix_article_chunks_embedding_ivfflat"
    ))
    conn.execute(sa.text(
        "DROP INDEX IF EXISTS ix_article_chunks_embedding_hnsw"
    ))

    conn.execute(sa.text(
        "UPDATE article_chunks "
        "SET embedding = NULL, "
        "    embedding_status = 'pending', "
        "    embedded_at = NULL, "
        "    embedding_model = NULL"
    ))

    conn.execute(sa.text(
        "ALTER TABLE article_chunks "
        "ALTER COLUMN embedding TYPE vector(768) "
        "USING NULL::vector(768)"
    ))
