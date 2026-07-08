"""fix attachment_status_enum labels to lowercase

Revision ID: 3ad0efe5d9ff
Revises: 48ecd9633977
Create Date: 2026-07-08 13:10:56.535968

The DB enum 'attachment_status_enum' was created with uppercase labels
('TEMPORARY', 'ATTACHED') but the Python model uses lowercase values
('temporary', 'attached').  This migration renames the labels to match.
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '3ad0efe5d9ff'
down_revision = '48ecd9633977'
branch_labels = None
depends_on = None


def upgrade():
    conn = op.get_bind()

    # Rename enum labels from UPPERCASE → lowercase.
    # ALTER TYPE ... RENAME VALUE is available in PostgreSQL 10+.
    # Safe to run even if labels are already lowercase (will raise an error
    # only if the old label doesn't exist, so we guard with a check).
    result = conn.execute(sa.text(
        "SELECT enumlabel FROM pg_enum "
        "JOIN pg_type ON pg_enum.enumtypid = pg_type.oid "
        "WHERE pg_type.typname = 'attachment_status_enum'"
    ))
    existing_labels = {row[0] for row in result}

    if 'TEMPORARY' in existing_labels:
        conn.execute(sa.text(
            "ALTER TYPE attachment_status_enum RENAME VALUE 'TEMPORARY' TO 'temporary'"
        ))
    if 'ATTACHED' in existing_labels:
        conn.execute(sa.text(
            "ALTER TYPE attachment_status_enum RENAME VALUE 'ATTACHED' TO 'attached'"
        ))

    # Also update any existing rows that may have the old uppercase values
    # (defensive – table may be empty at this point).
    conn.execute(sa.text(
        "UPDATE media_assets SET attachment_status = 'temporary' "
        "WHERE attachment_status::text = 'TEMPORARY'"
    ))
    conn.execute(sa.text(
        "UPDATE media_assets SET attachment_status = 'attached' "
        "WHERE attachment_status::text = 'ATTACHED'"
    ))


def downgrade():
    conn = op.get_bind()

    result = conn.execute(sa.text(
        "SELECT enumlabel FROM pg_enum "
        "JOIN pg_type ON pg_enum.enumtypid = pg_type.oid "
        "WHERE pg_type.typname = 'attachment_status_enum'"
    ))
    existing_labels = {row[0] for row in result}

    if 'temporary' in existing_labels:
        conn.execute(sa.text(
            "ALTER TYPE attachment_status_enum RENAME VALUE 'temporary' TO 'TEMPORARY'"
        ))
    if 'attached' in existing_labels:
        conn.execute(sa.text(
            "ALTER TYPE attachment_status_enum RENAME VALUE 'attached' TO 'ATTACHED'"
        ))
