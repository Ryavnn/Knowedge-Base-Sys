"""Add changelogs table

Revision ID: a9b3c5d7e2f1
Revises: f2a4c6e81d90
Create Date: 2026-08-12 18:20:00.000000
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB

revision = 'a9b3c5d7e2f1'
down_revision = 'f2a4c6e81d90'
branch_labels = None
depends_on = None

def upgrade():
    # Make sure we clean up the enum if it was partially created
    op.execute(sa.text('DROP TYPE IF EXISTS changelog_category_enum CASCADE'))

    op.create_table(
        'changelogs',
        sa.Column('id', UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text('gen_random_uuid()')),
        sa.Column('product_id', UUID(as_uuid=True), sa.ForeignKey('products.id', ondelete='CASCADE'), nullable=False),
        sa.Column('version', sa.String(50), nullable=False),
        sa.Column('title', sa.String(500), nullable=False),
        sa.Column('description', sa.Text, nullable=True),
        sa.Column('improvements', JSONB, server_default='[]', nullable=False),
        sa.Column('fixes', JSONB, server_default='[]', nullable=False),
        sa.Column('breaking_changes', JSONB, server_default='[]', nullable=False),
        sa.Column('published_at', sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column('created_at', sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
    )
    op.create_index('ix_changelogs_published_at', 'changelogs', ['published_at'])
    op.create_index('ix_changelogs_product_id', 'changelogs', ['product_id'])

def downgrade():
    op.drop_index('ix_changelogs_product_id', table_name='changelogs')
    op.drop_index('ix_changelogs_published_at', table_name='changelogs')
    op.drop_table('changelogs')
