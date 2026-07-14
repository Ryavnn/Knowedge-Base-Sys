"""Module 13 - Gemini Embeddings Pipeline: embedding lifecycle columns

Revision ID: c9d4f2a87b31
Revises: b7f3e9c12a45
Create Date: 2026-07-10 12:00:00.000000

What this migration does:
  1. Creates embedding_status_enum PostgreSQL ENUM type.
  2. Adds four new columns to article_chunks:
       - embedding_status  ENUM  default='pending'   (indexed)
       - embedded_at       TIMESTAMPTZ nullable
       - embedding_model   VARCHAR(128) nullable
       - embedding_version INTEGER default=1
  3. Backfills existing rows: embedding_status = 'pending'.
  4. Creates ix_article_chunks_embedding_status index.

Downgrade:
  - Drops the four columns and the ENUM type.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = 'c9d4f2a87b31'
down_revision = 'b7f3e9c12a45'
branch_labels = None
depends_on = None


def upgrade():
    conn = op.get_bind()

    # ── 1. Create embedding_status_enum (idempotent) ──────────────────────
    conn.execute(sa.text(
        "DO $$ BEGIN "
        "  CREATE TYPE embedding_status_enum AS ENUM "
        "  ('pending', 'processing', 'completed', 'failed'); "
        "EXCEPTION WHEN duplicate_object THEN NULL; "
        "END $$"
    ))

    embedding_status_pg = postgresql.ENUM(
        'pending', 'processing', 'completed', 'failed',
        name='embedding_status_enum',
        create_type=False,
    )

    # ── 2. Add new columns to article_chunks ──────────────────────────────
    inspector = sa.inspect(conn)
    existing_cols = {
        col["name"]
        for col in inspector.get_columns("article_chunks")
    }

    if "embedding_status" not in existing_cols:
        op.add_column(
            "article_chunks",
            sa.Column(
                "embedding_status",
                embedding_status_pg,
                nullable=True,   # temporarily nullable for backfill
                server_default="pending",
            ),
        )

    if "embedded_at" not in existing_cols:
        op.add_column(
            "article_chunks",
            sa.Column(
                "embedded_at",
                sa.DateTime(timezone=True),
                nullable=True,
            ),
        )

    if "embedding_model" not in existing_cols:
        op.add_column(
            "article_chunks",
            sa.Column(
                "embedding_model",
                sa.String(128),
                nullable=True,
            ),
        )

    if "embedding_version" not in existing_cols:
        op.add_column(
            "article_chunks",
            sa.Column(
                "embedding_version",
                sa.Integer(),
                nullable=True,
                server_default="1",
            ),
        )

    # ── 3. Backfill existing rows ─────────────────────────────────────────
    conn.execute(sa.text(
        "UPDATE article_chunks "
        "SET embedding_status = 'pending', embedding_version = 1 "
        "WHERE embedding_status IS NULL"
    ))

    # ── 4. Make columns NOT NULL now that all rows are filled ─────────────
    conn.execute(sa.text(
        "ALTER TABLE article_chunks "
        "ALTER COLUMN embedding_status SET NOT NULL"
    ))
    conn.execute(sa.text(
        "ALTER TABLE article_chunks "
        "ALTER COLUMN embedding_version SET NOT NULL"
    ))

    # ── 5. Create index on embedding_status ──────────────────────────────
    conn.execute(sa.text(
        "CREATE INDEX IF NOT EXISTS ix_article_chunks_embedding_status "
        "ON article_chunks (embedding_status)"
    ))


def downgrade():
    conn = op.get_bind()

    # Drop index
    conn.execute(sa.text(
        "DROP INDEX IF EXISTS ix_article_chunks_embedding_status"
    ))

    # Drop columns
    for col in ("embedding_version", "embedding_model", "embedded_at", "embedding_status"):
        try:
            op.drop_column("article_chunks", col)
        except Exception:
            pass  # column may not exist if migration was partially applied

    # Drop ENUM type
    conn.execute(sa.text("DROP TYPE IF EXISTS embedding_status_enum"))
