"""Phase 20: customer ownership reassignment ledger (append-only).

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7

Additive only: one new table plus append-only triggers. No existing table, column or row is touched.
Written against the SQLAlchemy model; the SQLite path is exercised by tests, the PostgreSQL path is NOT yet
executed (see docs/rework/PHASE_20_PORTFOLIO_REPORT.md).
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from backend.app.models import portfolio_guards

revision: str = "c3d4e5f6a7b8"
down_revision: Union[str, None] = "b2c3d4e5f6a7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "customer_reassignments",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("registration_id", sa.Uuid, sa.ForeignKey("member_registrations.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("from_leader_id", sa.Uuid, sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("to_leader_id", sa.Uuid, sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("reason", sa.Text, nullable=False),
        sa.Column("approval_reference", sa.String(60), nullable=False),
        sa.Column("approved_by", sa.Uuid, sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("ip_address", sa.String(50)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("from_leader_id <> to_leader_id", name="ck_reassignment_distinct_leaders"),
        sa.CheckConstraint("length(trim(reason)) >= 10", name="ck_reassignment_reason_len"),
        sa.CheckConstraint("length(trim(approval_reference)) >= 3", name="ck_reassignment_approval_ref"),
    )
    op.create_index("ix_customer_reassignments_from_leader_id", "customer_reassignments", ["from_leader_id"])
    op.create_index("ix_customer_reassignments_to_leader_id", "customer_reassignments", ["to_leader_id"])
    op.create_index("ix_customer_reassignments_approved_by", "customer_reassignments", ["approved_by"])
    op.create_index("ix_reassign_registration_created", "customer_reassignments", ["registration_id", "created_at"])
    # Search/pagination support for the portfolio views (own-Leader and global lists).
    op.create_index("ix_member_reg_leader_created", "member_registrations", ["leader_account_id", "created_at"])
    dialect = op.get_bind().dialect.name
    for stmt in (portfolio_guards.POSTGRESQL if dialect == "postgresql" else portfolio_guards.SQLITE):
        op.execute(stmt)


def downgrade() -> None:
    dialect = op.get_bind().dialect.name
    for stmt in (portfolio_guards.POSTGRESQL_DROP if dialect == "postgresql" else portfolio_guards.SQLITE_DROP):
        op.execute(stmt)
    op.drop_index("ix_member_reg_leader_created", table_name="member_registrations")
    op.drop_table("customer_reassignments")
