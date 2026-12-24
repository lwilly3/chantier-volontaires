"""liens personnels temporaires pour indiquer les presents

Revision ID: 0012
Revises: 0011
Create Date: 2026-12-24
"""
from alembic import op
import sqlalchemy as sa


revision = '0012'
down_revision = '0011'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'acces_presences',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('nom', sa.String(length=60), nullable=False),
        sa.Column('token', sa.String(length=64), nullable=False),
        sa.Column('valable_du', sa.Date(), nullable=False),
        sa.Column('valable_au', sa.Date(), nullable=False),
        sa.Column('cree_par', sa.String(length=200), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('acces_presences', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_acces_presences_token'), ['token'], unique=True)


def downgrade() -> None:
    with op.batch_alter_table('acces_presences', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_acces_presences_token'))
    op.drop_table('acces_presences')
