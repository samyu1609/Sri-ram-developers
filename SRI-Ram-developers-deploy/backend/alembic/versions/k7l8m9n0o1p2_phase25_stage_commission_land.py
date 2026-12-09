"""Phase 25 parts 4C and 5 - Leader stage promotions, commission sign-off, commissions, land holdings.

Revision ID: k7l8m9n0o1p2
Revises: j6k7l8m9n0o1
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "k7l8m9n0o1p2"
down_revision: Union[str, None] = "j6k7l8m9n0o1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _user_fk():
    return sa.ForeignKey("users.id", ondelete="SET NULL")


def _ts():
    return [
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
    ]


def upgrade() -> None:
    op.create_table(
        "leader_stage_promotions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("leader_account_id", sa.Uuid(), sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("from_stage", sa.Integer(), nullable=False),
        sa.Column("to_stage", sa.Integer(), nullable=False),
        sa.Column("checks", sa.JSON(), nullable=False),
        sa.Column("note", sa.Text()),
        sa.Column("promoted_by", sa.Uuid(), _user_fk()),
        *_ts(),
        sa.CheckConstraint("to_stage = from_stage + 1", name="ck_leader_stage_one_step"),
        sa.UniqueConstraint("leader_account_id", "to_stage", name="uq_leader_stage_once"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_leader_stage_promotions_id", "leader_stage_promotions", ["id"])
    op.create_index("ix_leader_stage_promotions_leader_account_id", "leader_stage_promotions", ["leader_account_id"])

    op.create_table(
        "commission_signoffs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("reference", sa.String(120), nullable=False),
        sa.Column("signed_by_name", sa.String(150), nullable=False),
        sa.Column("note", sa.Text()),
        sa.Column("recorded_by", sa.Uuid(), _user_fk()),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.Column("revoked_by", sa.Uuid(), _user_fk()),
        sa.Column("revoke_reason", sa.Text()),
        *_ts(),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_commission_signoffs_id", "commission_signoffs", ["id"])

    op.create_table(
        "leader_commissions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("leader_account_id", sa.Uuid(), sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("booking_id", sa.Uuid(), sa.ForeignKey("plot_bookings.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("member_registration_id", sa.Uuid(), sa.ForeignKey("member_registrations.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("base_amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("rate_percent", sa.Numeric(5, 2), nullable=False),
        sa.Column("gross_amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("tds_percent", sa.Numeric(5, 2), nullable=False),
        sa.Column("tds_amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("net_amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("status", sa.String(12), nullable=False, server_default="CALCULATED"),
        sa.Column("calculated_by", sa.Uuid(), _user_fk()),
        sa.Column("approved_by", sa.Uuid(), _user_fk()),
        sa.Column("approved_at", sa.DateTime(timezone=True)),
        sa.Column("paid_by", sa.Uuid(), _user_fk()),
        sa.Column("paid_at", sa.DateTime(timezone=True)),
        sa.Column("payout_reference", sa.String(80)),
        sa.Column("reject_reason", sa.Text()),
        *_ts(),
        sa.UniqueConstraint("booking_id", name="uq_leader_commission_booking"),
        sa.CheckConstraint("status IN ('CALCULATED','APPROVED','PAID','REJECTED')", name="ck_leader_commission_status"),
        sa.CheckConstraint("gross_amount >= 0 AND net_amount >= 0", name="ck_leader_commission_amounts"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_leader_commissions_id", "leader_commissions", ["id"])
    op.create_index("ix_leader_commissions_leader_account_id", "leader_commissions", ["leader_account_id"])
    op.create_index("ix_leader_commissions_status", "leader_commissions", ["status"])
    op.create_index("ix_leader_commission_leader_status", "leader_commissions", ["leader_account_id", "status"])

    op.create_table(
        "leader_land_holdings",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("holder_type", sa.String(8), nullable=False),
        sa.Column("holder_user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("leader_account_id", sa.Uuid(), sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("land_record_id", sa.Uuid(), sa.ForeignKey("land_records.id", ondelete="RESTRICT")),
        sa.Column("description", sa.String(255), nullable=False),
        sa.Column("area_sqft", sa.Numeric(12, 2)),
        sa.Column("amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("reference_number", sa.String(80)),
        sa.Column("invested_on", sa.Date(), nullable=False),
        sa.Column("status", sa.String(12), nullable=False, server_default="RECORDED"),
        sa.Column("recorded_by", sa.Uuid(), _user_fk()),
        sa.Column("verified_by", sa.Uuid(), _user_fk()),
        sa.Column("verified_at", sa.DateTime(timezone=True)),
        sa.Column("cancel_reason", sa.Text()),
        *_ts(),
        sa.CheckConstraint("amount > 0", name="ck_land_holding_amount"),
        sa.CheckConstraint("status IN ('RECORDED','VERIFIED','CANCELLED')", name="ck_land_holding_status"),
        sa.CheckConstraint("holder_type IN ('LEADER','MEMBER')", name="ck_land_holding_holder_type"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_leader_land_holdings_id", "leader_land_holdings", ["id"])
    op.create_index("ix_leader_land_holdings_holder_user_id", "leader_land_holdings", ["holder_user_id"])
    op.create_index("ix_leader_land_holdings_leader_account_id", "leader_land_holdings", ["leader_account_id"])
    op.create_index("ix_leader_land_holdings_status", "leader_land_holdings", ["status"])
    op.create_index("ix_land_holding_holder", "leader_land_holdings", ["holder_type", "holder_user_id"])


def downgrade() -> None:
    for name, table in (("ix_land_holding_holder", "leader_land_holdings"), ("ix_leader_land_holdings_status", "leader_land_holdings"),
                        ("ix_leader_land_holdings_leader_account_id", "leader_land_holdings"),
                        ("ix_leader_land_holdings_holder_user_id", "leader_land_holdings"), ("ix_leader_land_holdings_id", "leader_land_holdings"),
                        ("ix_leader_commission_leader_status", "leader_commissions"), ("ix_leader_commissions_status", "leader_commissions"),
                        ("ix_leader_commissions_leader_account_id", "leader_commissions"), ("ix_leader_commissions_id", "leader_commissions"),
                        ("ix_commission_signoffs_id", "commission_signoffs"),
                        ("ix_leader_stage_promotions_leader_account_id", "leader_stage_promotions"),
                        ("ix_leader_stage_promotions_id", "leader_stage_promotions")):
        op.drop_index(name, table_name=table)
    for t in ("leader_land_holdings", "leader_commissions", "commission_signoffs", "leader_stage_promotions"):
        op.drop_table(t)
