"""Phase 21 part 3 (rest): bank statement evidence, company bank accounts, partial refunds.

Revision ID: a2c3d4e5f6b8
Revises: f1b2c3d4e5f7

* ``payment_evidence``: + narration, search_text, batch_id (bank-statement lines).
* ``payments``: + refunded_amount (NOT NULL, default 0). Existing REFUNDED payments are set to their full amount.
* ``company_bank_accounts``: new table; one primary account at most (partial unique index).
Purely additive; no row is deleted. The SQLite path is exercised by tests; PostgreSQL is not executed by them.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from backend.app.models import finance_guards

revision: str = "a2c3d4e5f6b8"
down_revision: Union[str, None] = "f1b2c3d4e5f7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Plain ADD COLUMN (not batch mode): on SQLite a batch rebuild would DROP the guard triggers of these tables.
    op.add_column("payment_evidence", sa.Column("narration", sa.String(200), nullable=True))
    op.add_column("payment_evidence", sa.Column("search_text", sa.String(400), nullable=True))
    op.add_column("payment_evidence", sa.Column("batch_id", sa.String(40), nullable=True))
    op.create_index("ix_payment_evidence_batch_id", "payment_evidence", ["batch_id"])

    op.add_column("payments", sa.Column("refunded_amount", sa.Numeric(14, 2), nullable=False, server_default="0"))
    op.execute("UPDATE payments SET refunded_amount = amount WHERE status = 'REFUNDED'")

    op.create_table(
        "company_bank_accounts",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("label", sa.String(80), nullable=False),
        sa.Column("account_name", sa.String(150), nullable=False),
        sa.Column("bank_name", sa.String(100), nullable=False),
        sa.Column("branch_name", sa.String(100), nullable=True),
        sa.Column("account_number", sa.String(18), nullable=False),
        sa.Column("ifsc", sa.String(11), nullable=False),
        sa.Column("account_type", sa.String(20), nullable=False),
        sa.Column("upi_id", sa.String(100), nullable=True),
        sa.Column("purpose", sa.String(200), nullable=True),
        sa.Column("is_active", sa.Boolean, nullable=False),
        sa.Column("is_primary", sa.Boolean, nullable=False),
        sa.Column("updated_by", sa.Uuid, sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.UniqueConstraint("ifsc", "account_number", name="uq_company_bank_account"),
    )
    op.create_index("ix_company_bank_accounts_id", "company_bank_accounts", ["id"])
    op.create_index("uq_company_bank_primary", "company_bank_accounts", ["is_primary"], unique=True,
                    sqlite_where=sa.text("is_primary = 1"), postgresql_where=sa.text("is_primary"))


def downgrade() -> None:
    op.drop_table("company_bank_accounts")
    op.drop_index("ix_payment_evidence_batch_id", table_name="payment_evidence")
    # SQLite rebuilds a table to drop a column, which also drops its triggers: put the guards back afterwards.
    with op.batch_alter_table("payments") as b:
        b.drop_column("refunded_amount")
    with op.batch_alter_table("payment_evidence") as b:
        b.drop_column("batch_id")
        b.drop_column("search_text")
        b.drop_column("narration")
    if op.get_bind().dialect.name == "sqlite":
        for stmt in finance_guards.RECEIPT_SQLITE + finance_guards.EVIDENCE_SQLITE:
            op.execute(stmt)
