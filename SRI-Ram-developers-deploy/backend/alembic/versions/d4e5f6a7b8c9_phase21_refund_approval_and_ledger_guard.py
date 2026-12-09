"""Phase 21: approval-gated refunds + append-only financial ledger.

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8

Additive only: one new table (payment_refund_requests) and database triggers that make
``financial_transactions`` append-only. No existing column or row is changed. Existing ledger rows keep
working; from this migration on they can no longer be UPDATEd or DELETEd.
The SQLite path is exercised by tests; the PostgreSQL path is NOT yet executed (see
docs/rework/PHASE_21_PAYMENT_RECONCILIATION_TESTS.md).
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from backend.app.models import finance_guards

revision: str = "d4e5f6a7b8c9"
down_revision: Union[str, None] = "c3d4e5f6a7b8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "payment_refund_requests",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("payment_id", sa.Uuid, sa.ForeignKey("payments.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("booking_id", sa.Uuid, sa.ForeignKey("plot_bookings.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("reason", sa.Text, nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("requested_by", sa.Uuid, sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("requested_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("decided_by", sa.Uuid, sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("decision_note", sa.Text, nullable=True),
        sa.Column("approval_reference", sa.String(60), nullable=True),
        sa.Column("ledger_reference", sa.String(100), nullable=True),
        sa.CheckConstraint("length(trim(reason)) >= 10", name="ck_refund_reason_len"),
        sa.CheckConstraint("amount > 0", name="ck_refund_amount_positive"),
        sa.CheckConstraint("status IN ('PENDING','APPROVED','REJECTED')", name="ck_refund_status"),
    )
    op.create_index("ix_payment_refund_requests_id", "payment_refund_requests", ["id"])
    op.create_index("ix_payment_refund_requests_payment_id", "payment_refund_requests", ["payment_id"])
    op.create_index("ix_payment_refund_requests_booking_id", "payment_refund_requests", ["booking_id"])
    op.create_index("ix_payment_refund_requests_status", "payment_refund_requests", ["status"])
    op.create_index("ix_payment_refund_requests_requested_by", "payment_refund_requests", ["requested_by"])
    op.create_index("ix_payment_refund_requests_decided_by", "payment_refund_requests", ["decided_by"])
    op.create_index("ix_refund_payment_status", "payment_refund_requests", ["payment_id", "status"])
    pg = op.get_bind().dialect.name == "postgresql"
    for stmt in (finance_guards.LEDGER_POSTGRESQL + finance_guards.REFUND_POSTGRESQL) if pg else \
            (finance_guards.LEDGER_SQLITE + finance_guards.REFUND_SQLITE):
        op.execute(stmt)


def downgrade() -> None:
    pg = op.get_bind().dialect.name == "postgresql"
    for stmt in (finance_guards.REFUND_POSTGRESQL_DROP + finance_guards.LEDGER_POSTGRESQL_DROP) if pg else \
            (finance_guards.REFUND_SQLITE_DROP + finance_guards.LEDGER_SQLITE_DROP):
        op.execute(stmt)
    op.drop_table("payment_refund_requests")
