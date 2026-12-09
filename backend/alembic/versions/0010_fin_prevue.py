"""fin prevue du chantier (les jours suivants sont une marge en cas de retard)

Revision ID: 0010
Revises: 0009
Create Date: 2026-12-09
"""
from alembic import op
import sqlalchemy as sa


revision = '0010'
down_revision = '0009'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('parametres', schema=None) as batch_op:
        batch_op.add_column(sa.Column('date_fin_prevue', sa.Date(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('parametres', schema=None) as batch_op:
        batch_op.drop_column('date_fin_prevue')
