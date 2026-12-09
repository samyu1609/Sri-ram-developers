"""Add staged member/leader approvals and one-time password activation.

Revision ID: d8e9f0a1b2c3
Revises: c7d8e9f0a1b2
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "d8e9f0a1b2c3"
down_revision: Union[str, None] = "c7d8e9f0a1b2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("channel_partners") as batch_op:
        batch_op.alter_column("partner_code", existing_type=sa.String(50), nullable=True)
        batch_op.alter_column("referral_reference_id", existing_type=sa.String(64), nullable=True)
        batch_op.add_column(sa.Column("rejection_reason", sa.Text(), nullable=True))
    with op.batch_alter_table("buyer_profiles") as batch_op:
        batch_op.add_column(sa.Column("leader_review_status", sa.String(30), nullable=False, server_default="NOT_REQUIRED"))
        batch_op.add_column(sa.Column("leader_reviewed_by", sa.Uuid(), nullable=True))
        batch_op.add_column(sa.Column("leader_reviewed_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column("leader_rejection_reason", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("activation_required", sa.Boolean(), nullable=False, server_default=sa.false()))
        batch_op.create_foreign_key("fk_buyer_profiles_leader_reviewed_by", "users", ["leader_reviewed_by"], ["id"], ondelete="SET NULL")
        batch_op.create_index("ix_buyer_profiles_leader_review_status", ["leader_review_status"])
    with op.batch_alter_table("document_records") as batch_op:
        batch_op.add_column(sa.Column("channel_partner_id", sa.Uuid(), nullable=True))
        batch_op.create_index("ix_document_records_channel_partner_id", ["channel_partner_id"])
        batch_op.create_foreign_key("fk_document_records_channel_partner_id", "channel_partners", ["channel_partner_id"], ["id"], ondelete="CASCADE")

    op.create_table(
        "registration_approval_history",
        sa.Column("subject_type", sa.String(20), nullable=False),
        sa.Column("subject_id", sa.String(64), nullable=False),
        sa.Column("stage", sa.String(40), nullable=False),
        sa.Column("decision", sa.String(30), nullable=False),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("actor_user_id", sa.Uuid(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["actor_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_registration_approval_history_subject_type", "registration_approval_history", ["subject_type"])
    op.create_index("ix_registration_approval_history_subject_id", "registration_approval_history", ["subject_id"])
    op.create_index("ix_registration_approval_history_actor_user_id", "registration_approval_history", ["actor_user_id"])
    op.create_table(
        "registration_activation_tokens",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("purpose", sa.String(20), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_registration_activation_tokens_user_id", "registration_activation_tokens", ["user_id"])
    op.create_index("ix_registration_activation_tokens_expires_at", "registration_activation_tokens", ["expires_at"])
    op.create_index("ix_registration_activation_token_hash", "registration_activation_tokens", ["token_hash"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_registration_activation_token_hash", table_name="registration_activation_tokens")
    op.drop_index("ix_registration_activation_tokens_expires_at", table_name="registration_activation_tokens")
    op.drop_index("ix_registration_activation_tokens_user_id", table_name="registration_activation_tokens")
    op.drop_table("registration_activation_tokens")
    op.drop_index("ix_registration_approval_history_actor_user_id", table_name="registration_approval_history")
    op.drop_index("ix_registration_approval_history_subject_id", table_name="registration_approval_history")
    op.drop_index("ix_registration_approval_history_subject_type", table_name="registration_approval_history")
    op.drop_table("registration_approval_history")
    with op.batch_alter_table("document_records") as batch_op:
        batch_op.drop_constraint("fk_document_records_channel_partner_id", type_="foreignkey")
        batch_op.drop_index("ix_document_records_channel_partner_id")
        batch_op.drop_column("channel_partner_id")
    with op.batch_alter_table("buyer_profiles") as batch_op:
        batch_op.drop_index("ix_buyer_profiles_leader_review_status")
        batch_op.drop_constraint("fk_buyer_profiles_leader_reviewed_by", type_="foreignkey")
        batch_op.drop_column("activation_required")
        batch_op.drop_column("leader_rejection_reason")
        batch_op.drop_column("leader_reviewed_at")
        batch_op.drop_column("leader_reviewed_by")
        batch_op.drop_column("leader_review_status")
    with op.batch_alter_table("channel_partners") as batch_op:
        batch_op.drop_column("rejection_reason")
