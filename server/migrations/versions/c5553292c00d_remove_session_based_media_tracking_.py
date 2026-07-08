"""remove session-based media tracking columns

Revision ID: c5553292c00d
Revises: 3ad0efe5d9ff
Create Date: 2026-07-08 14:26:31.239676

Drops upload_session_id, attachment_status, and attached_at from
media_assets, and removes the now-unused attachment_status_enum type.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = 'c5553292c00d'
down_revision = '3ad0efe5d9ff'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('media_assets', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_media_assets_upload_session_id'))
        batch_op.drop_column('upload_session_id')
        batch_op.drop_column('attached_at')
        batch_op.drop_column('attachment_status')

    # Drop the orphaned enum type
    op.execute("DROP TYPE IF EXISTS attachment_status_enum")


def downgrade():
    # Recreate the enum type first
    conn = op.get_bind()
    conn.execute(sa.text(
        "DO $$ BEGIN "
        "  CREATE TYPE attachment_status_enum AS ENUM ('temporary', 'attached'); "
        "EXCEPTION WHEN duplicate_object THEN NULL; "
        "END $$"
    ))

    with op.batch_alter_table('media_assets', schema=None) as batch_op:
        batch_op.add_column(sa.Column(
            'attachment_status',
            postgresql.ENUM('temporary', 'attached', name='attachment_status_enum', create_type=False),
            server_default='temporary',
            nullable=False
        ))
        batch_op.add_column(sa.Column(
            'attached_at',
            sa.DateTime(timezone=True),
            nullable=True
        ))
        batch_op.add_column(sa.Column(
            'upload_session_id',
            sa.UUID(),
            nullable=True
        ))
        batch_op.create_index(
            batch_op.f('ix_media_assets_upload_session_id'),
            ['upload_session_id'],
            unique=False
        )
