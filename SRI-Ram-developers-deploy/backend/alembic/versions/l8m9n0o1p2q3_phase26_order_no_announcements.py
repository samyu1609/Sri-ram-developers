"""Phase 26 - order-wise Leader number and Admin announcements.

Revision ID: l8m9n0o1p2q3
Revises: k7l8m9n0o1p2
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "l8m9n0o1p2q3"
down_revision: Union[str, None] = "k7l8m9n0o1p2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # No batch mode: recreating leader_accounts on SQLite would drop its identifier-guard triggers.
    op.add_column("leader_accounts", sa.Column("order_no", sa.Integer(), nullable=True))
    op.create_index("uq_leader_accounts_order_no", "leader_accounts", ["order_no"], unique=True)

    # Leaders whose fee is already VERIFIED get their number in the order it was verified.
    bind = op.get_bind()
    rows = bind.execute(sa.text(
        "SELECT leader_account_id, MIN(verified_at) AS v FROM leader_fee_payments "
        "WHERE verified_at IS NOT NULL AND receipt_number IS NOT NULL "
        "GROUP BY leader_account_id ORDER BY v, leader_account_id")).fetchall()
    n = 0
    for leader_id, _v in rows:
        n += 1
        bind.execute(sa.text("UPDATE leader_accounts SET order_no = :n WHERE id = :i"), {"n": n, "i": leader_id})
    if n:
        bind.execute(sa.text("DELETE FROM id_sequences WHERE name = 'leader-order-no'"))
        bind.execute(sa.text("INSERT INTO id_sequences (name, value) VALUES ('leader-order-no', :n)"), {"n": n})

    op.add_column("meeting_sessions", sa.Column("minutes", sa.Text(), nullable=True))
    op.add_column("meeting_sessions", sa.Column("minutes_updated_at", sa.DateTime(timezone=True), nullable=True))

    op.create_table(
        "announcements",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(150), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("audience", sa.String(10), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
        sa.Column("created_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("withdrawn_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("withdrawn_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.CheckConstraint("audience IN ('LEADERS','MEMBERS','ALL')", name="ck_announcement_audience"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_announcements_id", "announcements", ["id"])
    op.create_index("ix_announcements_audience", "announcements", ["audience"])
    op.create_index("ix_announcements_is_active", "announcements", ["is_active"])


def downgrade() -> None:
    op.drop_column("meeting_sessions", "minutes_updated_at")
    op.drop_column("meeting_sessions", "minutes")
    op.drop_index("ix_announcements_is_active", table_name="announcements")
    op.drop_index("ix_announcements_audience", table_name="announcements")
    op.drop_index("ix_announcements_id", table_name="announcements")
    op.drop_table("announcements")
    op.drop_index("uq_leader_accounts_order_no", table_name="leader_accounts")
    op.drop_column("leader_accounts", "order_no")
