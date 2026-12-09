"""Require verified Leader mobile OTP before first activation.

Revision ID: h4i5j6k7l8m9
Revises: g3h4i5j6k7l8
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "h4i5j6k7l8m9"
down_revision: Union[str, None] = "g3h4i5j6k7l8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("leader_accounts", sa.Column("mobile_verified_at", sa.DateTime(timezone=True), nullable=True))
    op.execute(sa.text("UPDATE leader_accounts SET mobile_verified_at=activated_at WHERE status IN ('ACTIVE','SUSPENDED') AND activated_at IS NOT NULL"))
    op.create_table(
        "leader_activation_otp_challenges",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("activation_token_id", sa.Uuid(), sa.ForeignKey("registration_activation_tokens.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("destination_hash", sa.String(64), nullable=False),
        sa.Column("code_hash", sa.String(64), nullable=False),
        sa.Column("provider", sa.String(20), nullable=False),
        sa.Column("delivery_status", sa.String(20)),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("attempts", sa.Integer(), server_default="0", nullable=False),
        sa.Column("verified", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True)),
        sa.Column("ip_address", sa.String(50)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.CheckConstraint("attempts >= 0", name="ck_leader_activation_otp_attempts"),
        sa.PrimaryKeyConstraint("id"),
    )
    for name, columns in (
        ("ix_leader_activation_otp_challenges_activation_token_id", ["activation_token_id"]),
        ("ix_leader_activation_otp_challenges_user_id", ["user_id"]),
        ("ix_leader_activation_otp_challenges_destination_hash", ["destination_hash"]),
        ("ix_leader_activation_otp_challenges_ip_address", ["ip_address"]),
        ("ix_leader_activation_otp_token_created", ["activation_token_id", "created_at"]),
    ):
        op.create_index(name, "leader_activation_otp_challenges", columns)


def downgrade() -> None:
    for name in (
        "ix_leader_activation_otp_token_created", "ix_leader_activation_otp_challenges_ip_address",
        "ix_leader_activation_otp_challenges_destination_hash", "ix_leader_activation_otp_challenges_user_id",
        "ix_leader_activation_otp_challenges_activation_token_id",
    ):
        op.drop_index(name, table_name="leader_activation_otp_challenges")
    op.drop_table("leader_activation_otp_challenges")
    op.drop_column("leader_accounts", "mobile_verified_at")
