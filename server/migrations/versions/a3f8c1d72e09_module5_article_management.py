"""module 5 - article management versioning media assets

Revision ID: a3f8c1d72e09
Revises: 96fed9a26505
Create Date: 2026-07-07 13:20:00.000000

Creates:
  - articles          (article model with status/type enums)
  - article_versions  (append-only version snapshots)
  - media_assets      (media file metadata)
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = 'a3f8c1d72e09'
down_revision = '96fed9a26505'
branch_labels = None
depends_on = None


def upgrade():
    conn = op.get_bind()

    # ── Enum types (idempotent – safe to re-run) ──────────────────────────────
    # Using DO blocks so re-running never raises DuplicateObject.
    conn.execute(sa.text(
        "DO $$ BEGIN "
        "  CREATE TYPE article_status_enum AS ENUM "
        "  ('draft', 'pending_review', 'published', 'rejected', 'archived'); "
        "EXCEPTION WHEN duplicate_object THEN NULL; "
        "END $$"
    ))
    conn.execute(sa.text(
        "DO $$ BEGIN "
        "  CREATE TYPE article_type_enum AS ENUM "
        "  ('sop', 'faq', 'product', 'guide'); "
        "EXCEPTION WHEN duplicate_object THEN NULL; "
        "END $$"
    ))
    conn.execute(sa.text(
        "DO $$ BEGIN "
        "  CREATE TYPE media_file_type_enum AS ENUM "
        "  ('image', 'screenshot', 'gif', 'video', 'pdf', 'attachment'); "
        "EXCEPTION WHEN duplicate_object THEN NULL; "
        "END $$"
    ))

    # Use postgresql.ENUM with create_type=False so SQLAlchemy's event system
    # does NOT attempt a second CREATE TYPE when op.create_table fires.
    article_status = postgresql.ENUM(
        'draft', 'pending_review', 'published', 'rejected', 'archived',
        name='article_status_enum', create_type=False
    )
    article_type = postgresql.ENUM(
        'sop', 'faq', 'product', 'guide',
        name='article_type_enum', create_type=False
    )
    media_file_type = postgresql.ENUM(
        'image', 'screenshot', 'gif', 'video', 'pdf', 'attachment',
        name='media_file_type_enum', create_type=False
    )

    inspector = sa.inspect(conn)
    existing_tables = inspector.get_table_names()

    # ── articles ──────────────────────────────────────────────────────────────
    if 'articles' not in existing_tables:
        op.create_table(
            'articles',
            sa.Column('title', sa.String(length=512), nullable=False),
            sa.Column('slug', sa.String(length=600), nullable=False),
            sa.Column('content', sa.Text(), nullable=False),
            sa.Column('summary', sa.Text(), nullable=True),
            sa.Column('status', article_status, nullable=False),
            sa.Column('article_type', article_type, nullable=False),
            sa.Column('author_id', sa.UUID(), nullable=False),
            sa.Column('reviewed_by', sa.UUID(), nullable=True),
            sa.Column('rejection_note', sa.Text(), nullable=True),
            sa.Column('version', sa.Integer(), nullable=False, server_default='1'),
            sa.Column('published_at', sa.DateTime(timezone=True), nullable=True),
            sa.Column('last_reviewed_at', sa.DateTime(timezone=True), nullable=True),
            # BaseModelMixin fields
            sa.Column('id', sa.UUID(), nullable=False),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(['author_id'], ['users.id'], ondelete='RESTRICT'),
            sa.ForeignKeyConstraint(['reviewed_by'], ['users.id'], ondelete='SET NULL'),
            sa.PrimaryKeyConstraint('id'),
        )
        with op.batch_alter_table('articles', schema=None) as batch_op:
            batch_op.create_index(batch_op.f('ix_articles_slug'), ['slug'], unique=True)
            batch_op.create_index(batch_op.f('ix_articles_status'), ['status'], unique=False)
            batch_op.create_index(batch_op.f('ix_articles_article_type'), ['article_type'], unique=False)
            batch_op.create_index(batch_op.f('ix_articles_author_id'), ['author_id'], unique=False)

    # ── article_versions ──────────────────────────────────────────────────────
    if 'article_versions' not in existing_tables:
        op.create_table(
            'article_versions',
            sa.Column('id', sa.UUID(), nullable=False),
            sa.Column('article_id', sa.UUID(), nullable=False),
            sa.Column('version_number', sa.Integer(), nullable=False),
            sa.Column('content_snapshot', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
            sa.Column('changed_by', sa.UUID(), nullable=True),
            sa.Column('change_summary', sa.Text(), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(['article_id'], ['articles.id'], ondelete='CASCADE'),
            sa.ForeignKeyConstraint(['changed_by'], ['users.id'], ondelete='SET NULL'),
            sa.PrimaryKeyConstraint('id'),
        )
        with op.batch_alter_table('article_versions', schema=None) as batch_op:
            batch_op.create_index(
                batch_op.f('ix_article_versions_article_id'), ['article_id'], unique=False
            )
            batch_op.create_index(
                batch_op.f('ix_article_versions_changed_by'), ['changed_by'], unique=False
            )

    # ── media_assets ──────────────────────────────────────────────────────────
    if 'media_assets' not in existing_tables:
        op.create_table(
            'media_assets',
            sa.Column('article_id', sa.UUID(), nullable=True),
            sa.Column('uploaded_by', sa.UUID(), nullable=True),
            sa.Column('file_name', sa.String(length=512), nullable=False),
            sa.Column('original_name', sa.String(length=512), nullable=False),
            sa.Column('file_type', media_file_type, nullable=False),
            sa.Column('mime_type', sa.String(length=127), nullable=False),
            sa.Column('file_size', sa.BigInteger(), nullable=False),
            sa.Column('storage_path', sa.String(length=1024), nullable=False),
            sa.Column('alt_text', sa.String(length=512), nullable=True),
            # BaseModelMixin fields
            sa.Column('id', sa.UUID(), nullable=False),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(['article_id'], ['articles.id'], ondelete='CASCADE'),
            sa.ForeignKeyConstraint(['uploaded_by'], ['users.id'], ondelete='SET NULL'),
            sa.PrimaryKeyConstraint('id'),
        )
        with op.batch_alter_table('media_assets', schema=None) as batch_op:
            batch_op.create_index(
                batch_op.f('ix_media_assets_article_id'), ['article_id'], unique=False
            )
            batch_op.create_index(
                batch_op.f('ix_media_assets_uploaded_by'), ['uploaded_by'], unique=False
            )


def downgrade():
    # Drop in reverse dependency order
    with op.batch_alter_table('media_assets', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_media_assets_uploaded_by'))
        batch_op.drop_index(batch_op.f('ix_media_assets_article_id'))
    op.drop_table('media_assets')

    with op.batch_alter_table('article_versions', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_article_versions_changed_by'))
        batch_op.drop_index(batch_op.f('ix_article_versions_article_id'))
    op.drop_table('article_versions')

    with op.batch_alter_table('articles', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_articles_author_id'))
        batch_op.drop_index(batch_op.f('ix_articles_article_type'))
        batch_op.drop_index(batch_op.f('ix_articles_status'))
        batch_op.drop_index(batch_op.f('ix_articles_slug'))
    op.drop_table('articles')

    # Drop custom enum types
    op.execute('DROP TYPE IF EXISTS media_file_type_enum')
    op.execute('DROP TYPE IF EXISTS article_type_enum')
    op.execute('DROP TYPE IF EXISTS article_status_enum')
