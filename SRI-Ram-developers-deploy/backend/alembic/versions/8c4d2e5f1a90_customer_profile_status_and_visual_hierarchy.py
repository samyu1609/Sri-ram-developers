"""customer_profile_status_and_visual_hierarchy

Revision ID: 8c4d2e5f1a90
Revises: 7b3c9e1a4f20
Create Date: 2026-12-01 16:00:00.000000

Add customer profile lifecycle status (`PENDING`, `KYC_VERIFIED`, `ACTIVE`,
`BOOKED`, `COMPLETED`) and compliant visual sponsor / channel-partner hierarchy
columns to `buyer_profiles` (strictly visual tracking; brokerage remains
single-level per verified direct plot sale).
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "8c4d2e5f1a90"
down_revision: Union[str, None] = "7b3c9e1a4f20"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("buyer_profiles", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("profile_status", sa.String(length=30), nullable=False, server_default="PENDING")
        )
        batch_op.add_column(sa.Column("assigned_agent_id", sa.Uuid(), nullable=True))
        batch_op.add_column(sa.Column("sponsor_buyer_id", sa.Uuid(), nullable=True))
        batch_op.add_column(sa.Column("sponsor_user_id", sa.Uuid(), nullable=True))
        batch_op.add_column(sa.Column("sponsor_code", sa.String(length=50), nullable=True))
        batch_op.add_column(
            sa.Column("placement_side", sa.String(length=10), nullable=True, server_default="LEFT")
        )
        batch_op.add_column(
            sa.Column("tree_stage", sa.Integer(), nullable=False, server_default="1")
        )
        batch_op.create_index(op.f("ix_buyer_profiles_profile_status"), ["profile_status"], unique=False)
        batch_op.create_index(op.f("ix_buyer_profiles_assigned_agent_id"), ["assigned_agent_id"], unique=False)
        batch_op.create_index(op.f("ix_buyer_profiles_sponsor_buyer_id"), ["sponsor_buyer_id"], unique=False)
        batch_op.create_index(op.f("ix_buyer_profiles_sponsor_user_id"), ["sponsor_user_id"], unique=False)
        batch_op.create_index(op.f("ix_buyer_profiles_sponsor_code"), ["sponsor_code"], unique=False)
        batch_op.create_foreign_key(
            "fk_buyer_profiles_assigned_agent_id",
            "channel_partners",
            ["assigned_agent_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_foreign_key(
            "fk_buyer_profiles_sponsor_buyer_id",
            "buyer_profiles",
            ["sponsor_buyer_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_foreign_key(
            "fk_buyer_profiles_sponsor_user_id",
            "users",
            ["sponsor_user_id"],
            ["id"],
            ondelete="SET NULL",
        )


def downgrade() -> None:
    with op.batch_alter_table("buyer_profiles", schema=None) as batch_op:
        batch_op.drop_constraint("fk_buyer_profiles_sponsor_user_id", type_="foreignkey")
        batch_op.drop_constraint("fk_buyer_profiles_sponsor_buyer_id", type_="foreignkey")
        batch_op.drop_constraint("fk_buyer_profiles_assigned_agent_id", type_="foreignkey")
        batch_op.drop_index(op.f("ix_buyer_profiles_sponsor_code"))
        batch_op.drop_index(op.f("ix_buyer_profiles_sponsor_user_id"))
        batch_op.drop_index(op.f("ix_buyer_profiles_sponsor_buyer_id"))
        batch_op.drop_index(op.f("ix_buyer_profiles_assigned_agent_id"))
        batch_op.drop_index(op.f("ix_buyer_profiles_profile_status"))
        batch_op.drop_column("tree_stage")
        batch_op.drop_column("placement_side")
        batch_op.drop_column("sponsor_code")
        batch_op.drop_column("sponsor_user_id")
        batch_op.drop_column("sponsor_buyer_id")
        batch_op.drop_column("assigned_agent_id")
        batch_op.drop_column("profile_status")
