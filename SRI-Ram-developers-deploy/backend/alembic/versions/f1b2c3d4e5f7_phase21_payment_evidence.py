"""Phase 21 part 3: payment evidence (gateway callbacks; bank statement lines later).

Revision ID: f1b2c3d4e5f7
Revises: e5f6a7b8c9d0

Adds ``payment_evidence``: what a gateway (Razorpay) reported. Evidence only - it never verifies a payment.
Unique per (provider, event_id) so a re-delivered callback is stored once. Rows cannot be deleted and their facts
cannot change (triggers). Purely additive; no existing table or row is touched.
The SQLite path is exercised by tests; the PostgreSQL path is NOT executed by the automated tests.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from backend.app.models import finance_guards

revision: str = "f1b2c3d4e5f7"
down_revision: Union[str, None] = "e5f6a7b8c9d0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "payment_evidence",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("source", sa.String(20), nullable=False),
        sa.Column("provider", sa.String(30), nullable=False),
        sa.Column("event_id", sa.String(120), nullable=False),
        sa.Column("event_type", sa.String(60), nullable=False),
        sa.Column("evidence_status", sa.String(20), nullable=False),
        sa.Column("gateway_payment_id", sa.String(100), nullable=True),
        sa.Column("gateway_order_id", sa.String(100), nullable=True),
        sa.Column("bank_reference", sa.String(100), nullable=True),
        sa.Column("upi_reference", sa.String(100), nullable=True),
        sa.Column("amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("currency", sa.String(10), nullable=False),
        sa.Column("method", sa.String(30), nullable=True),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("payload_sha256", sa.String(64), nullable=False),
        sa.Column("matched_payment_id", sa.Uuid, sa.ForeignKey("payments.id", ondelete="SET NULL"), nullable=True),
        sa.Column("match_note", sa.String(200), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.UniqueConstraint("provider", "event_id", name="uq_payment_evidence_provider_event"),
        sa.CheckConstraint("amount > 0", name="ck_evidence_amount_positive"),
        sa.CheckConstraint("evidence_status IN ('CAPTURED','FAILED','REFUNDED')", name="ck_evidence_status"),
    )
    for col in ("id", "source", "provider", "evidence_status", "gateway_payment_id", "bank_reference",
                "upi_reference", "matched_payment_id"):
        op.create_index(f"ix_payment_evidence_{col}", "payment_evidence", [col])
    pg = op.get_bind().dialect.name == "postgresql"
    for stmt in finance_guards.EVIDENCE_POSTGRESQL if pg else finance_guards.EVIDENCE_SQLITE:
        op.execute(stmt)


def downgrade() -> None:
    pg = op.get_bind().dialect.name == "postgresql"
    for stmt in finance_guards.EVIDENCE_POSTGRESQL_DROP if pg else finance_guards.EVIDENCE_SQLITE_DROP:
        op.execute(stmt)
    op.drop_table("payment_evidence")
