"""Alter embedding column from VECTOR(768) to VECTOR(2048)

Revision ID: d8e2f1a93b56
Revises: c9d4f2a87b31
Create Date: 2026-07-23 11:30:00.000000

What this migration does:
  1. Drops the existing IVFFlat index on the embedding column (if it exists).
  2. Alters the embedding column from VECTOR(768) to VECTOR(2048) to support
     the nvidia/nemotron-3-embed-1b embedding model (via OpenRouter).
  3. Clears all existing embeddings (they are 768-dim and incompatible).
  4. Resets all embedding_status values to 'pending' so the retry job
     re-embeds all chunks with the new model.

Downgrade:
  - Reverses the column type back to VECTOR(768).
  - Clears embeddings (incompatible dimensions).
  - Resets statuses to 'pending'.
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'd8e2f1a93b56'
down_revision = 'bcf7be821877'
branch_labels = None
depends_on = None


def upgrade():
    conn = op.get_bind()

    # 1. Drop existing IVFFlat index on embedding (if exists)
    conn.execute(sa.text(
        "DROP INDEX IF EXISTS ix_article_chunks_embedding_ivfflat"
    ))

    # 2. Clear all existing embeddings (768-dim → incompatible with 2048-dim)
    conn.execute(sa.text(
        "UPDATE article_chunks "
        "SET embedding = NULL, "
        "    embedding_status = 'pending', "
        "    embedded_at = NULL, "
        "    embedding_model = NULL "
        "WHERE embedding IS NOT NULL"
    ))

    # 3. Alter embedding column type from VECTOR(768) to VECTOR(2048)
    conn.execute(sa.text(
        "ALTER TABLE article_chunks "
        "ALTER COLUMN embedding TYPE vector(2048) "
        "USING embedding::text::vector(2048)"
    ))


def downgrade():
    conn = op.get_bind()

    # Drop any index on embedding
    conn.execute(sa.text(
        "DROP INDEX IF EXISTS ix_article_chunks_embedding_ivfflat"
    ))

    # Clear all embeddings (2048-dim → incompatible with 768-dim)
    conn.execute(sa.text(
        "UPDATE article_chunks "
        "SET embedding = NULL, "
        "    embedding_status = 'pending', "
        "    embedded_at = NULL, "
        "    embedding_model = NULL "
        "WHERE embedding IS NOT NULL"
    ))

    # Revert to VECTOR(768)
    conn.execute(sa.text(
        "ALTER TABLE article_chunks "
        "ALTER COLUMN embedding TYPE vector(768) "
        "USING embedding::text::vector(768)"
    ))
