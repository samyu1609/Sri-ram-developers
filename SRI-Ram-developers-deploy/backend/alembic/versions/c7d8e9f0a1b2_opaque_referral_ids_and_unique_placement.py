"""Add opaque referral references and unique sponsor placements.

Revision ID: c7d8e9f0a1b2
Revises: a5f7c91d2e44
"""
from secrets import token_urlsafe
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c7d8e9f0a1b2"
down_revision: Union[str, None] = "a5f7c91d2e44"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("channel_partners", sa.Column("referral_reference_id", sa.String(length=64), nullable=True))
    op.add_column("buyer_profiles", sa.Column("referral_reference_id", sa.String(length=64), nullable=True))
    bind = op.get_bind()
    for table, prefix in (("channel_partners", "SRC-L-"), ("buyer_profiles", "SRC-M-")):
        ids = bind.execute(sa.text(f"SELECT id FROM {table} WHERE referral_reference_id IS NULL")).fetchall()
        for row in ids:
            bind.execute(
                sa.text(f"UPDATE {table} SET referral_reference_id = :reference WHERE id = :id"),
                {"reference": prefix + token_urlsafe(18), "id": row[0]},
            )
    with op.batch_alter_table("channel_partners") as batch_op:
        batch_op.alter_column("referral_reference_id", nullable=False)
    with op.batch_alter_table("buyer_profiles") as batch_op:
        batch_op.alter_column("referral_reference_id", nullable=False)
    op.create_index("ix_channel_partners_referral_reference_id", "channel_partners", ["referral_reference_id"], unique=True)
    op.create_index("ix_buyer_profiles_referral_reference_id", "buyer_profiles", ["referral_reference_id"], unique=True)
    with op.batch_alter_table("channel_partners") as batch_op:
        batch_op.create_check_constraint("ck_channel_partner_referral_prefix", "referral_reference_id LIKE 'SRC-L-%'")
    with op.batch_alter_table("buyer_profiles") as batch_op:
        batch_op.create_check_constraint("ck_buyer_referral_prefix", "referral_reference_id LIKE 'SRC-M-%'")

    duplicates = bind.execute(sa.text(
        "SELECT sponsor_buyer_id, placement_side, COUNT(*) AS n FROM buyer_profiles "
        "WHERE sponsor_buyer_id IS NOT NULL AND placement_side IN ('LEFT', 'RIGHT') "
        "GROUP BY sponsor_buyer_id, placement_side HAVING COUNT(*) > 1"
    )).fetchall()
    if duplicates:
        raise RuntimeError(
            "Existing duplicate sponsor placements were found. Review and resolve these records before retrying this migration."
        )
    op.create_index(
        "uq_buyer_sponsor_placement",
        "buyer_profiles",
        ["sponsor_buyer_id", "placement_side"],
        unique=True,
        postgresql_where=sa.text("sponsor_buyer_id IS NOT NULL"),
        sqlite_where=sa.text("sponsor_buyer_id IS NOT NULL"),
    )


def downgrade() -> None:
    op.drop_index("uq_buyer_sponsor_placement", table_name="buyer_profiles")
    with op.batch_alter_table("buyer_profiles") as batch_op:
        batch_op.drop_constraint("ck_buyer_referral_prefix", type_="check")
    with op.batch_alter_table("channel_partners") as batch_op:
        batch_op.drop_constraint("ck_channel_partner_referral_prefix", type_="check")
    op.drop_index("ix_buyer_profiles_referral_reference_id", table_name="buyer_profiles")
    op.drop_index("ix_channel_partners_referral_reference_id", table_name="channel_partners")
    op.drop_column("buyer_profiles", "referral_reference_id")
    op.drop_column("channel_partners", "referral_reference_id")
