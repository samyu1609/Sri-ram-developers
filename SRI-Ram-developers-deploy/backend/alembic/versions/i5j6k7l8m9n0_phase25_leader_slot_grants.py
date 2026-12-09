"""Phase 25 part 4 - Admin-granted extra direct slots.

Adds member_registrations.root_slot_no (backfilled LEFT=1, RIGHT=2), swaps the first-level uniqueness index from
(leader, side) to (leader, slot number) so more than two first-level members are possible once an Admin grants slots,
and creates leader_slot_grants.

Revision ID: i5j6k7l8m9n0
Revises: h4i5j6k7l8m9
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "i5j6k7l8m9n0"
down_revision: Union[str, None] = "h4i5j6k7l8m9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_WHERE = "parent_registration_id IS NULL AND root_slot_no IS NOT NULL AND status = 'APPROVED'"
_OLD_WHERE = "parent_registration_id IS NULL AND placement_side IS NOT NULL AND status = 'APPROVED'"


def upgrade() -> None:
    op.add_column("member_registrations", sa.Column("root_slot_no", sa.Integer(), nullable=True))
    # Old index first: the backfill must not collide with it, and it is replaced below.
    op.drop_index("uq_member_tree_root_side", table_name="member_registrations")
    op.execute(sa.text("UPDATE member_registrations SET root_slot_no = CASE placement_side WHEN 'LEFT' THEN 1 WHEN 'RIGHT' THEN 2 END "
                       "WHERE parent_registration_id IS NULL AND status = 'APPROVED' AND placement_side IN ('LEFT','RIGHT')"))
    op.create_index("uq_member_tree_root_slot", "member_registrations", ["leader_account_id", "root_slot_no"], unique=True,
                    postgresql_where=sa.text(_WHERE), sqlite_where=sa.text(_WHERE))
    op.create_table(
        "leader_slot_grants",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("leader_account_id", sa.Uuid(), sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("extra_slots", sa.Integer(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("granted_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.Column("revoked_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("revoke_reason", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.CheckConstraint("extra_slots >= 1", name="ck_leader_slot_grants_extra_positive"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_leader_slot_grants_leader_account_id", "leader_slot_grants", ["leader_account_id"])
    op.create_index("ix_leader_slot_grants_leader_active", "leader_slot_grants", ["leader_account_id", "revoked_at"])


def downgrade() -> None:
    op.drop_index("ix_leader_slot_grants_leader_active", table_name="leader_slot_grants")
    op.drop_index("ix_leader_slot_grants_leader_account_id", table_name="leader_slot_grants")
    op.drop_table("leader_slot_grants")
    op.drop_index("uq_member_tree_root_slot", table_name="member_registrations")
    # Cannot restore the 2-slot rule if extra first-level members exist; refuse instead of corrupting data.
    bind = op.get_bind()
    extra = bind.execute(sa.text("SELECT COUNT(*) FROM member_registrations WHERE root_slot_no > 2 AND status = 'APPROVED'")).scalar()
    if extra:
        raise RuntimeError("Downgrade blocked: members occupy extra first-level slots. Move or remove them first.")
    op.create_index("uq_member_tree_root_side", "member_registrations", ["leader_account_id", "placement_side"], unique=True,
                    postgresql_where=sa.text(_OLD_WHERE), sqlite_where=sa.text(_OLD_WHERE))
    with op.batch_alter_table("member_registrations") as batch:
        batch.drop_column("root_slot_no")
