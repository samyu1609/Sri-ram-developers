"""Phase 25 part 4B - Leader joining fee records.

Revision ID: j6k7l8m9n0o1
Revises: i5j6k7l8m9n0
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "j6k7l8m9n0o1"
down_revision: Union[str, None] = "i5j6k7l8m9n0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_LIVE = "status IN ('RECORDED','VERIFIED')"
_NOT_REJ = "status <> 'REJECTED'"


def _user_fk():
    return sa.ForeignKey("users.id", ondelete="SET NULL")


def upgrade() -> None:
    op.create_table(
        "leader_fee_payments",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("leader_account_id", sa.Uuid(), sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("method", sa.String(20), nullable=False),
        sa.Column("reference_number", sa.String(80), nullable=False),
        sa.Column("received_on", sa.Date(), nullable=False),
        sa.Column("note", sa.Text()),
        sa.Column("status", sa.String(12), nullable=False, server_default="RECORDED"),
        sa.Column("recorded_by", sa.Uuid(), _user_fk()),
        sa.Column("verified_by", sa.Uuid(), _user_fk()),
        sa.Column("verified_at", sa.DateTime(timezone=True)),
        sa.Column("receipt_number", sa.String(40), unique=True),
        sa.Column("reject_reason", sa.Text()),
        sa.Column("refund_state", sa.String(12), nullable=False, server_default="NONE"),
        sa.Column("refund_reason", sa.Text()),
        sa.Column("refund_requested_by", sa.Uuid(), _user_fk()),
        sa.Column("refund_requested_at", sa.DateTime(timezone=True)),
        sa.Column("refund_decided_by", sa.Uuid(), _user_fk()),
        sa.Column("refund_decided_at", sa.DateTime(timezone=True)),
        sa.Column("refund_decision_note", sa.Text()),
        sa.Column("refund_reference", sa.String(80)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.CheckConstraint("amount > 0", name="ck_leader_fee_amount_positive"),
        sa.CheckConstraint("status IN ('RECORDED','VERIFIED','REJECTED','REFUNDED')", name="ck_leader_fee_status"),
        sa.CheckConstraint("method IN ('BANK_TRANSFER','UPI','CASH','CHEQUE')", name="ck_leader_fee_method"),
        sa.CheckConstraint("refund_state IN ('NONE','REQUESTED','REJECTED','APPROVED')", name="ck_leader_fee_refund_state"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_leader_fee_payments_leader_account_id", "leader_fee_payments", ["leader_account_id"])
    op.create_index("ix_leader_fee_payments_status", "leader_fee_payments", ["status"])
    op.create_index("uq_leader_fee_live", "leader_fee_payments", ["leader_account_id"], unique=True,
                    postgresql_where=sa.text(_LIVE), sqlite_where=sa.text(_LIVE))
    op.create_index("uq_leader_fee_reference", "leader_fee_payments", ["method", "reference_number"], unique=True,
                    postgresql_where=sa.text(_NOT_REJ), sqlite_where=sa.text(_NOT_REJ))


def downgrade() -> None:
    op.drop_index("uq_leader_fee_reference", table_name="leader_fee_payments")
    op.drop_index("uq_leader_fee_live", table_name="leader_fee_payments")
    op.drop_index("ix_leader_fee_payments_status", table_name="leader_fee_payments")
    op.drop_index("ix_leader_fee_payments_leader_account_id", table_name="leader_fee_payments")
    op.drop_table("leader_fee_payments")
