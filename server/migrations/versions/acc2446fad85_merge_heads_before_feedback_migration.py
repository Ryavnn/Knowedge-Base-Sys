"""Merge heads before feedback migration

Revision ID: acc2446fad85
Revises: 6ba0a83cce7f, d8e2f1a93b56
Create Date: 2026-07-29 09:12:41.566905

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'acc2446fad85'
down_revision = ('6ba0a83cce7f', 'd8e2f1a93b56')
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    pass
