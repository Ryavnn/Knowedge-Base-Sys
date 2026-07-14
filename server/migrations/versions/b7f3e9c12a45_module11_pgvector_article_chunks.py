"""Module 11 - pgvector infrastructure and article_chunks table

Revision ID: b7f3e9c12a45
Revises: a3f8c1d72e09
Create Date: 2026-07-10 11:35:00.000000

What this migration does:
  1. Enables the pgvector extension (CREATE EXTENSION IF NOT EXISTS vector).
  2. Creates the chunk_type_enum PostgreSQL ENUM type.
  3. Creates the article_chunks table with:
       - UUID primary key
       - Foreign key to articles (CASCADE DELETE)
       - chunk_index, chunk_text, heading_path, chunk_type, token_count
       - embedding VECTOR(768) for pgvector similarity search
       - metadata JSONB
       - created_at / updated_at timestamps
  4. Creates supporting indexes:
       - ix_article_chunks_article_id
       - ix_article_chunks_chunk_type
       - GIN index on metadata (JSONB containment queries)
       - IVFFlat placeholder index on embedding (vector similarity search)

Downgrade:
  - Drops all indexes, the table, the ENUM, and (optionally) the extension.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = 'b7f3e9c12a45'
down_revision = 'a3f8c1d72e09'
branch_labels = None
depends_on = None


def upgrade():
    conn = op.get_bind()

    # ── 1. Enable pgvector extension ──────────────────────────────────────────
    conn.execute(sa.text("CREATE EXTENSION IF NOT EXISTS vector"))

    # ── 2. Create chunk_type_enum (idempotent) ────────────────────────────────
    conn.execute(sa.text(
        "DO $$ BEGIN "
        "  CREATE TYPE chunk_type_enum AS ENUM "
        "  ('heading', 'paragraph', 'sop_step', 'faq', 'note', 'warning'); "
        "EXCEPTION WHEN duplicate_object THEN NULL; "
        "END $$"
    ))

    chunk_type_pg = postgresql.ENUM(
        'heading', 'paragraph', 'sop_step', 'faq', 'note', 'warning',
        name='chunk_type_enum',
        create_type=False,   # already created above
    )

    # ── 3. Create article_chunks table ────────────────────────────────────────
    inspector = sa.inspect(conn)
    existing_tables = inspector.get_table_names()

    if 'article_chunks' not in existing_tables:
        op.create_table(
            'article_chunks',
            # ── BaseModelMixin fields ──
            sa.Column('id',         sa.UUID(),                  nullable=False),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),

            # ── Foreign key ──
            sa.Column('article_id', sa.UUID(), nullable=False),

            # ── Positional ──
            sa.Column('chunk_index', sa.Integer(), nullable=False),

            # ── Content ──
            sa.Column('chunk_text',   sa.Text(),         nullable=False),
            sa.Column('heading_path', sa.String(1024),   nullable=True),
            sa.Column('chunk_type',   chunk_type_pg,     nullable=False, server_default='paragraph'),

            # ── Token / size ──
            sa.Column('token_count', sa.Integer(), nullable=False, server_default='0'),

            # ── pgvector embedding (NULL until embedding module runs) ──
            sa.Column(
                'embedding',
                sa.Text(),          # placeholder column type; real type set via raw SQL below
                nullable=True,
            ),

            # ── JSONB metadata ──
            sa.Column('metadata', postgresql.JSONB(astext_type=sa.Text()), nullable=True),

            # ── Constraints ──
            sa.ForeignKeyConstraint(['article_id'], ['articles.id'], ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id'),
        )

        # ── Alter embedding column to VECTOR(768) after table creation ────────
        # op.create_table uses sa.Text() as a placeholder because SQLAlchemy
        # core does not natively understand pgvector.  We correct it here.
        conn.execute(sa.text(
            "ALTER TABLE article_chunks "
            "ALTER COLUMN embedding TYPE vector(768) "
            "USING embedding::vector(768)"
        ))

        # ── 4. Indexes ──────────────────────────────────────────────────────
        with op.batch_alter_table('article_chunks', schema=None) as batch_op:
            batch_op.create_index(
                'ix_article_chunks_article_id',
                ['article_id'],
                unique=False,
            )
            batch_op.create_index(
                'ix_article_chunks_chunk_type',
                ['chunk_type'],
                unique=False,
            )

        # GIN index on metadata for JSONB containment / path queries
        conn.execute(sa.text(
            "CREATE INDEX IF NOT EXISTS ix_article_chunks_metadata_gin "
            "ON article_chunks USING GIN (metadata)"
        ))

        # IVFFlat placeholder index for cosine similarity search.
        # lists=100 is appropriate for < 1M vectors; tune for production.
        # Commented out by default – uncomment once embeddings are populated,
        # as IVFFlat requires data to build the quantisation clusters.
        #
        # conn.execute(sa.text(
        #     "CREATE INDEX ix_article_chunks_embedding_ivfflat "
        #     "ON article_chunks "
        #     "USING ivfflat (embedding vector_cosine_ops) "
        #     "WITH (lists = 100)"
        # ))

        # HNSW index (preferred for pgvector >= 0.5.0, no training required).
        # Also commented until embeddings exist in the table.
        #
        # conn.execute(sa.text(
        #     "CREATE INDEX ix_article_chunks_embedding_hnsw "
        #     "ON article_chunks "
        #     "USING hnsw (embedding vector_cosine_ops)"
        # ))


def downgrade():
    conn = op.get_bind()

    inspector = sa.inspect(conn)
    existing_tables = inspector.get_table_names()

    if 'article_chunks' in existing_tables:
        # Drop all indexes first
        conn.execute(sa.text(
            "DROP INDEX IF EXISTS ix_article_chunks_metadata_gin"
        ))
        conn.execute(sa.text(
            "DROP INDEX IF EXISTS ix_article_chunks_embedding_ivfflat"
        ))
        conn.execute(sa.text(
            "DROP INDEX IF EXISTS ix_article_chunks_embedding_hnsw"
        ))

        with op.batch_alter_table('article_chunks', schema=None) as batch_op:
            batch_op.drop_index('ix_article_chunks_chunk_type')
            batch_op.drop_index('ix_article_chunks_article_id')

        op.drop_table('article_chunks')

    # Drop ENUM type
    conn.execute(sa.text("DROP TYPE IF EXISTS chunk_type_enum"))

    # NOTE: We intentionally do NOT drop the vector extension during downgrade
    # because other database objects may depend on it.  If you need to remove
    # the extension entirely, run: DROP EXTENSION IF EXISTS vector CASCADE;
