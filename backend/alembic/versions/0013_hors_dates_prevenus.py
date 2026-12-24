"""volontaires aux jours hors dates : marques comme prevenus

Revision ID: 0013
Revises: 0012
Create Date: 2026-12-24
"""
from alembic import op
import sqlalchemy as sa


revision = '0013'
down_revision = '0012'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('parametres', schema=None) as batch_op:
        batch_op.add_column(sa.Column('hors_dates_prevenus', sa.Boolean(), server_default=sa.false(), nullable=False))


def downgrade() -> None:
    with op.batch_alter_table('parametres', schema=None) as batch_op:
        batch_op.drop_column('hors_dates_prevenus')
