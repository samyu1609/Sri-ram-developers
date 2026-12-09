"""Phase 19: Leader-owned member onboarding (invitations, registrations, OTP challenges, member id counters).

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6

Additive only: four new tables. No existing table, column, role or password hash is touched.
Written against the SQLAlchemy models; NOT yet executed on PostgreSQL (see PHASE_19 docs).
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b2c3d4e5f6a7"
down_revision: Union[str, None] = "a1b2c3d4e5f6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TS = lambda: [sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
              sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False)]
LIVE = "status NOT IN ('REJECTED','WITHDRAWN')"


def upgrade() -> None:
    op.create_table("member_id_counters",
                    sa.Column("period", sa.String(6), primary_key=True), sa.Column("last_value", sa.Integer, nullable=False))

    op.create_table(
        "leader_invitations",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("leader_account_id", sa.Uuid, sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("token_enc", sa.Text),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.Column("created_by", sa.Uuid, sa.ForeignKey("users.id", ondelete="SET NULL")),
        *TS())
    op.create_index("ix_leader_invitations_leader_account_id", "leader_invitations", ["leader_account_id"])
    op.create_index("uq_leader_invitation_token_hash", "leader_invitations", ["token_hash"], unique=True)
    op.create_index("uq_leader_invitation_one_live", "leader_invitations", ["leader_account_id"], unique=True,
                    postgresql_where=sa.text("revoked_at IS NULL"), sqlite_where=sa.text("revoked_at IS NULL"))

    op.create_table(
        "member_registrations",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("leader_account_id", sa.Uuid, sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("invitation_id", sa.Uuid, sa.ForeignKey("leader_invitations.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("access_token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="DRAFT"),
        sa.Column("status_reason", sa.Text),
        sa.Column("full_name", sa.String(150), nullable=False),
        sa.Column("father_or_spouse_name", sa.String(150)),
        sa.Column("dob", sa.String(10)), sa.Column("gender", sa.String(10)),
        sa.Column("mobile", sa.String(20), nullable=False), sa.Column("email", sa.String(255), nullable=False),
        sa.Column("address_line1", sa.String(255)), sa.Column("city", sa.String(100)),
        sa.Column("state", sa.String(100)), sa.Column("postal_code", sa.String(12)),
        sa.Column("mobile_verified_at", sa.DateTime(timezone=True)), sa.Column("email_verified_at", sa.DateTime(timezone=True)),
        sa.Column("password_hash", sa.String(255)), sa.Column("password_set_at", sa.DateTime(timezone=True)),
        sa.Column("privacy_notice_version", sa.String(20)), sa.Column("terms_version", sa.String(20)),
        sa.Column("consent_accepted_at", sa.DateTime(timezone=True)), sa.Column("consent_ip", sa.String(50)),
        sa.Column("aadhaar_enc", sa.Text), sa.Column("aadhaar_hash", sa.String(64)), sa.Column("aadhaar_last4", sa.String(4)),
        sa.Column("pan_enc", sa.Text), sa.Column("pan_hash", sa.String(64)),
        sa.Column("bank_account_enc", sa.Text), sa.Column("bank_account_last4", sa.String(4)),
        sa.Column("bank_ifsc", sa.String(11)), sa.Column("bank_name", sa.String(100)),
        sa.Column("submitted_at", sa.DateTime(timezone=True)),
        sa.Column("decided_by", sa.Uuid, sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("decided_at", sa.DateTime(timezone=True)),
        sa.Column("user_id", sa.Uuid, sa.ForeignKey("users.id", ondelete="RESTRICT"), unique=True),
        sa.Column("member_login_id", sa.String(30), unique=True),
        sa.Column("id_period", sa.String(6)), sa.Column("id_seq", sa.Integer),
        sa.Column("activated_at", sa.DateTime(timezone=True)),
        sa.Column("version", sa.Integer, nullable=False, server_default="1"),
        sa.CheckConstraint("status IN ('DRAFT','PENDING_APPROVAL','APPROVED','REJECTED','WITHDRAWN')", name="ck_member_registrations_status"),
        *TS())
    for col in ("leader_account_id", "status", "member_login_id"):
        op.create_index(f"ix_member_registrations_{col}", "member_registrations", [col])
    for name, cols, extra in (("uq_member_reg_mobile_live", ["mobile"], ""), ("uq_member_reg_email_live", ["email"], ""),
                              ("uq_member_reg_aadhaar_live", ["aadhaar_hash"], "aadhaar_hash IS NOT NULL AND "),
                              ("uq_member_reg_pan_live", ["pan_hash"], "pan_hash IS NOT NULL AND ")):
        w = sa.text(extra + LIVE)
        op.create_index(name, "member_registrations", cols, unique=True, postgresql_where=w, sqlite_where=w)

    op.create_table(
        "otp_challenges",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("registration_id", sa.Uuid, sa.ForeignKey("member_registrations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("channel", sa.String(10), nullable=False),
        sa.Column("destination_hash", sa.String(64), nullable=False),
        sa.Column("code_hash", sa.String(64), nullable=False),
        sa.Column("provider", sa.String(20), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("attempts", sa.Integer, nullable=False, server_default="0"),
        sa.Column("consumed_at", sa.DateTime(timezone=True)),
        sa.Column("verified", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("delivery_status", sa.String(20)), sa.Column("ip_address", sa.String(50)),
        sa.CheckConstraint("channel IN ('MOBILE','EMAIL')", name="ck_otp_channel"),
        *TS())
    op.create_index("ix_otp_reg_channel", "otp_challenges", ["registration_id", "channel"])
    op.create_index("ix_otp_challenges_destination_hash", "otp_challenges", ["destination_hash"])
    op.create_index("ix_otp_challenges_ip_address", "otp_challenges", ["ip_address"])


def downgrade() -> None:
    # Discards all registrations, OTP records and the Member ID counters. Never run where real Members exist.
    for t in ("otp_challenges", "member_registrations", "leader_invitations", "member_id_counters"):
        op.drop_table(t)
