"""Phase 18: Admin Leader management (leader_accounts, leader_id_counters + DB guards).

Revision ID: a1b2c3d4e5f6
Revises: f0a1b2c3d4e5

Additive only: two new tables. No existing table, column, role or password hash is touched.
Triggers (same SQL as backend/app/models/leader_guards.py) make generated IDs immutable and
make Leader account rows / counters non-deletable, so an issued ID can never be recycled.

Downgrade drops both tables. That DISCARDS the counters, so after a downgrade + upgrade the
numbering for existing months would restart: only downgrade on a database that holds no
production Leaders.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from backend.app.models import leader_guards

revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, None] = "f0a1b2c3d4e5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    op.create_table(
        "leader_id_counters",
        sa.Column("period", sa.String(6), primary_key=True),
        sa.Column("last_value", sa.Integer(), nullable=False),
    )
    op.create_table(
        "leader_accounts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("login_id", sa.String(30), nullable=False),
        sa.Column("reference_id", sa.String(30), nullable=False),
        sa.Column("id_period", sa.String(6), nullable=False),
        sa.Column("id_seq", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(24), nullable=False, server_default="DRAFT"),
        sa.Column("status_reason", sa.Text()),
        sa.Column("status_changed_at", sa.DateTime(timezone=True)),
        sa.Column("address_line1", sa.String(255)),
        sa.Column("address_line2", sa.String(255)),
        sa.Column("city", sa.String(100)),
        sa.Column("state", sa.String(100)),
        sa.Column("postal_code", sa.String(20)),
        sa.Column("country", sa.String(100), nullable=False, server_default="India"),
        sa.Column("business_name", sa.String(150)),
        sa.Column("business_type", sa.String(20)),
        sa.Column("pan_number", sa.String(10)),
        sa.Column("gst_number", sa.String(15)),
        sa.Column("kyc_status", sa.String(20), nullable=False, server_default="PENDING"),
        sa.Column("kyc_note", sa.Text()),
        sa.Column("kyc_verified_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("kyc_verified_at", sa.DateTime(timezone=True)),
        sa.Column("email_verified_at", sa.DateTime(timezone=True)),
        sa.Column("activated_at", sa.DateTime(timezone=True)),
        sa.Column("activation_sent_at", sa.DateTime(timezone=True)),
        sa.Column("activation_send_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("activation_delivery", sa.String(20)),
        sa.Column("is_synthetic", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.UniqueConstraint("id_period", "id_seq", name="uq_leader_accounts_period_seq"),
        sa.CheckConstraint("login_id LIKE 'SL-%'", name="ck_leader_accounts_login_prefix"),
        sa.CheckConstraint("reference_id LIKE 'SM-%'", name="ck_leader_accounts_reference_prefix"),
        sa.CheckConstraint("id_seq >= 1", name="ck_leader_accounts_seq_positive"),
        sa.CheckConstraint("status IN ('DRAFT','PENDING_VERIFICATION','ACTIVE','SUSPENDED','REJECTED')", name="ck_leader_accounts_status"),
        sa.CheckConstraint("kyc_status IN ('PENDING','VERIFIED','REJECTED')", name="ck_leader_accounts_kyc_status"),
    )
    op.create_index("ix_leader_accounts_user_id", "leader_accounts", ["user_id"], unique=True)
    op.create_index("ix_leader_accounts_login_id", "leader_accounts", ["login_id"], unique=True)
    op.create_index("ix_leader_accounts_reference_id", "leader_accounts", ["reference_id"], unique=True)
    op.create_index("ix_leader_accounts_id_period", "leader_accounts", ["id_period"])
    op.create_index("ix_leader_accounts_status", "leader_accounts", ["status"])
    op.create_index("ix_leader_accounts_kyc_status", "leader_accounts", ["kyc_status"])
    op.create_index("ix_leader_accounts_is_synthetic", "leader_accounts", ["is_synthetic"])
    op.create_index("uq_leader_accounts_pan_live", "leader_accounts", ["pan_number"], unique=True,
                    postgresql_where=sa.text("pan_number IS NOT NULL AND status <> 'REJECTED'"),
                    sqlite_where=sa.text("pan_number IS NOT NULL AND status <> 'REJECTED'"))

    stmts = leader_guards.SQLITE if bind.dialect.name == "sqlite" else leader_guards.POSTGRESQL if bind.dialect.name == "postgresql" else []
    for stmt in stmts:
        op.execute(sa.text(stmt))


def downgrade() -> None:
    bind = op.get_bind()
    drops = leader_guards.SQLITE_DROP if bind.dialect.name == "sqlite" else leader_guards.POSTGRESQL_DROP if bind.dialect.name == "postgresql" else []
    for stmt in drops:
        op.execute(sa.text(stmt))
    op.drop_table("leader_accounts")
    op.drop_table("leader_id_counters")
