"""Merge e1f3a2b84c67 and 97234d3ec68e into single head

Revision ID: f2a4c6e81d90
Revises: e1f3a2b84c67, 97234d3ec68e
Create Date: 2026-08-12 18:05:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'f2a4c6e81d90'
down_revision = ('e1f3a2b84c67', '97234d3ec68e')
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    pass
