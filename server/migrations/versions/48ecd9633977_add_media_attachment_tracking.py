"""add media attachment tracking

Revision ID: 48ecd9633977
Revises: a3f8c1d72e09
Create Date: 2026-07-07 14:24:50.280493

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '48ecd9633977'
down_revision = 'a3f8c1d72e09'
branch_labels = None
depends_on = None


def upgrade():
    # Create the AttachmentStatus enum
    attachment_status_enum = sa.Enum('TEMPORARY', 'ATTACHED', name='attachment_status_enum')
    attachment_status_enum.create(op.get_bind(), checkfirst=True)

    with op.batch_alter_table('media_assets', schema=None) as batch_op:
        batch_op.add_column(sa.Column('upload_session_id', sa.UUID(), nullable=True))
        batch_op.add_column(sa.Column('attachment_status', attachment_status_enum, server_default='TEMPORARY', nullable=False))
        batch_op.add_column(sa.Column('attached_at', sa.DateTime(timezone=True), nullable=True))
        batch_op.create_index(batch_op.f('ix_media_assets_upload_session_id'), ['upload_session_id'], unique=False)

def downgrade():
    with op.batch_alter_table('media_assets', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_media_assets_upload_session_id'))
        batch_op.drop_column('attached_at')
        batch_op.drop_column('attachment_status')
        batch_op.drop_column('upload_session_id')

    # Drop the Enum
    op.execute("DROP TYPE attachment_status_enum")
