"""Add concurrency-safe numeric partner and member ID allocators.

Revision ID: a5f7c91d2e44
Revises: 8c4d2e5f1a90
Create Date: 2026-12-04
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a5f7c91d2e44"
down_revision: Union[str, None] = "8c4d2e5f1a90"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("buyer_profiles", schema=None) as batch_op:
        batch_op.add_column(sa.Column("assigned_staff_id", sa.Uuid(), nullable=True))
        batch_op.create_index("ix_buyer_profiles_assigned_staff_id", ["assigned_staff_id"], unique=False)
        batch_op.create_foreign_key(
            "fk_buyer_profiles_assigned_staff_id",
            "users",
            ["assigned_staff_id"],
            ["id"],
            ondelete="SET NULL",
        )
    op.create_table(
        "id_sequences",
        sa.Column("name", sa.String(length=40), primary_key=True),
        sa.Column("value", sa.Integer(), nullable=False),
    )
    if op.get_bind().dialect.name == "postgresql":
        op.execute("CREATE SEQUENCE IF NOT EXISTS leader_id_seq")
        op.execute("CREATE SEQUENCE IF NOT EXISTS member_id_seq")
        op.execute(
            "SELECT setval('leader_id_seq', "
            "GREATEST(COALESCE((SELECT MAX(partner_code::bigint) FROM channel_partners "
            "WHERE partner_code ~ '^[0-9]+$'), 0), 1), "
            "EXISTS (SELECT 1 FROM channel_partners WHERE partner_code ~ '^[0-9]+$'))"
        )
        op.execute(
            "SELECT setval('member_id_seq', "
            "GREATEST(COALESCE((SELECT MAX(buyer_code::bigint) FROM buyer_profiles "
            "WHERE buyer_code ~ '^[0-9]+$'), 0), 1), "
            "EXISTS (SELECT 1 FROM buyer_profiles WHERE buyer_code ~ '^[0-9]+$'))"
        )


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        op.execute("DROP SEQUENCE IF EXISTS member_id_seq")
        op.execute("DROP SEQUENCE IF EXISTS leader_id_seq")
    op.drop_table("id_sequences")
    with op.batch_alter_table("buyer_profiles", schema=None) as batch_op:
        batch_op.drop_constraint("fk_buyer_profiles_assigned_staff_id", type_="foreignkey")
        batch_op.drop_index("ix_buyer_profiles_assigned_staff_id")
        batch_op.drop_column("assigned_staff_id")
