"""Add changelogs table

Revision ID: a9b3c5d7e2f1
Revises: f2a4c6e81d90
Create Date: 2026-08-12 18:20:00.000000
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = 'a9b3c5d7e2f1'
down_revision = 'f2a4c6e81d90'
branch_labels = None
depends_on = None

def upgrade():
    conn = op.get_bind()

    # Create changelog_category_enum
    conn.execute(sa.text("""
        DO $$ BEGIN
            CREATE TYPE changelog_category_enum AS ENUM
                ('feature', 'fix', 'improvement', 'breaking');
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$
    """))

    op.create_table(
        'changelogs',
        sa.Column('id', UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text('gen_random_uuid()')),
        sa.Column('version', sa.String(50), nullable=False),
        sa.Column('title', sa.String(500), nullable=False),
        sa.Column('description', sa.Text, nullable=True),
        sa.Column('category',
                  sa.dialects.postgresql.ENUM('feature', 'fix', 'improvement', 'breaking',
                          name='changelog_category_enum', create_type=False),
                  nullable=False, server_default='feature'),
        sa.Column('published_at', sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column('created_at', sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
    )

    op.create_index('ix_changelogs_published_at', 'changelogs', ['published_at'])
    op.create_index('ix_changelogs_category', 'changelogs', ['category'])

def downgrade():
    op.drop_index('ix_changelogs_category', table_name='changelogs')
    op.drop_index('ix_changelogs_published_at', table_name='changelogs')
    op.drop_table('changelogs')
    op.execute(sa.text('DROP TYPE IF EXISTS changelog_category_enum'))
