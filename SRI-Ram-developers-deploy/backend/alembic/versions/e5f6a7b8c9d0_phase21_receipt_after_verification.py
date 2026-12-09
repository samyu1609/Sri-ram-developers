"""Phase 21 part 2: receipt number only after verification.

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9

* ``payments.receipt_number`` becomes nullable (a PENDING / REJECTED payment has no receipt).
* New nullable ``payments.withdrawn_provisional_ref``. Under the old code a ``SRC-RCPT-...`` number was handed out
  at submission. For every payment that is NOT verified/refunded that number is COPIED to the new column and then
  cleared from ``receipt_number`` - nothing is deleted, and VERIFIED / REFUNDED receipts are not touched at all.
* Triggers: a receipt number can only exist on a VERIFIED/REFUNDED payment and can never change once issued.
  They are created AFTER the clean-up, so existing data cannot trip them.

Ledger rows (``financial_transactions``) are not touched. They only ever carried receipt numbers of verified payments.
The SQLite path is exercised by tests; the PostgreSQL path is NOT yet executed (see
docs/rework/PHASE_21_PAYMENT_RECONCILIATION_TESTS.md).
Downgrade restores the withdrawn numbers and removes the guard; it does not re-impose NOT NULL, because the
databases produced by the ERP migration had this column nullable already.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from backend.app.models import finance_guards

revision: str = "e5f6a7b8c9d0"
down_revision: Union[str, None] = "d4e5f6a7b8c9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_NOT_ISSUED = "status NOT IN ('VERIFIED','REFUNDED')"


def upgrade() -> None:
    with op.batch_alter_table("payments") as batch_op:
        batch_op.add_column(sa.Column("withdrawn_provisional_ref", sa.String(length=60), nullable=True))
        batch_op.alter_column("receipt_number", existing_type=sa.String(length=60), nullable=True)

    # Preserve, then clear, receipt numbers that were issued before verification.
    op.execute(
        f"UPDATE payments SET withdrawn_provisional_ref = receipt_number "
        f"WHERE receipt_number IS NOT NULL AND {_NOT_ISSUED}"
    )
    op.execute(f"UPDATE payments SET receipt_number = NULL WHERE receipt_number IS NOT NULL AND {_NOT_ISSUED}")

    pg = op.get_bind().dialect.name == "postgresql"
    for stmt in finance_guards.RECEIPT_POSTGRESQL if pg else finance_guards.RECEIPT_SQLITE:
        op.execute(stmt)


def downgrade() -> None:
    pg = op.get_bind().dialect.name == "postgresql"
    for stmt in finance_guards.RECEIPT_POSTGRESQL_DROP if pg else finance_guards.RECEIPT_SQLITE_DROP:
        op.execute(stmt)
    op.execute(
        "UPDATE payments SET receipt_number = withdrawn_provisional_ref "
        "WHERE receipt_number IS NULL AND withdrawn_provisional_ref IS NOT NULL"
    )
    with op.batch_alter_table("payments") as batch_op:
        batch_op.drop_column("withdrawn_provisional_ref")
