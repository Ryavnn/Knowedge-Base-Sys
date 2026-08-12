"""Add changes_requested to article_status_enum

Revision ID: b00000000002
Revises: b00000000001
Create Date: 2026-08-12 22:50:00.000000
"""
from alembic import op
import sqlalchemy as sa

revision = 'b00000000002'
down_revision = 'b00000000001'
branch_labels = None
depends_on = None

def upgrade():
    # Execute raw SQL to add the enum value. We use a try/except block 
    # to make it idempotent in case it was already added manually or by another script.
    conn = op.get_bind()
    conn.execute(sa.text("""
        DO $$ BEGIN
            ALTER TYPE article_status_enum ADD VALUE 'changes_requested';
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """))

def downgrade():
    # Postgres doesn't easily support removing enum values.
    pass
