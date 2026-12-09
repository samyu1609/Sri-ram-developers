"""Add a 1:2 placement tree to OTP-verified Member onboarding.

Revision ID: g3h4i5j6k7l8
Revises: c4d5e6f7a8b9
"""
from typing import Sequence, Union
from uuid import UUID

import sqlalchemy as sa
from alembic import op

revision: str = "g3h4i5j6k7l8"
down_revision: Union[str, None] = "c4d5e6f7a8b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("member_registrations", sa.Column("parent_registration_id", sa.Uuid(), nullable=True))
    op.add_column("member_registrations", sa.Column("tree_level", sa.Integer(), server_default="1", nullable=False))
    op.add_column("member_registrations", sa.Column("placement_side", sa.String(length=5), nullable=True))
    with op.batch_alter_table("member_registrations") as batch:
        batch.create_foreign_key("fk_member_reg_parent", "member_registrations", ["parent_registration_id"], ["id"], ondelete="RESTRICT")
        batch.create_index("ix_member_registrations_parent_registration_id", ["parent_registration_id"])
        batch.create_check_constraint("ck_member_registrations_tree_level", "tree_level BETWEEN 1 AND 7")
        batch.create_check_constraint("ck_member_registrations_tree_side", "placement_side IS NULL OR placement_side IN ('LEFT','RIGHT')")

    # Existing approved registrations were flat. Preserve all records and make their display tree deterministic.
    bind = op.get_bind()
    rows = bind.execute(sa.text("SELECT id, leader_account_id FROM member_registrations WHERE status='APPROVED' ORDER BY leader_account_id, created_at, id")).all()
    groups = {}
    for row in rows:
        groups.setdefault(str(row.leader_account_id), []).append(row)
    for leader_rows in groups.values():
        roots, children, levels = set(), {}, {}
        for row in leader_rows:
            parent_id = None
            side = None
            level = 1
            candidates = [None, *[k for k, v in levels.items() if v < 7]]
            for candidate in candidates:
                occupied = roots if candidate is None else children.setdefault(candidate, set())
                free = next((s for s in ("LEFT", "RIGHT") if s not in occupied), None)
                if free is not None:
                    parent_id, side = candidate, free
                    level = 1 if candidate is None else levels[candidate] + 1
                    occupied.add(free)
                    break
            if side is None:
                # Keep unusual legacy overflow visible without inventing a >2 direct-child position.
                continue
            bind.execute(sa.text("UPDATE member_registrations SET parent_registration_id=:parent, tree_level=:level, placement_side=:side WHERE id=:id")
                         .bindparams(sa.bindparam("parent", type_=sa.Uuid()), sa.bindparam("id", type_=sa.Uuid())),
                         {"parent": UUID(parent_id) if parent_id else None, "level": level, "side": side, "id": UUID(str(row.id))})
            levels[str(row.id)] = level
    op.create_index("uq_member_tree_root_side", "member_registrations", ["leader_account_id", "placement_side"], unique=True,
                    postgresql_where=sa.text("parent_registration_id IS NULL AND placement_side IS NOT NULL AND status = 'APPROVED'"),
                    sqlite_where=sa.text("parent_registration_id IS NULL AND placement_side IS NOT NULL AND status = 'APPROVED'"))
    op.create_index("uq_member_tree_child_side", "member_registrations", ["parent_registration_id", "placement_side"], unique=True,
                    postgresql_where=sa.text("parent_registration_id IS NOT NULL AND placement_side IS NOT NULL AND status = 'APPROVED'"),
                    sqlite_where=sa.text("parent_registration_id IS NOT NULL AND placement_side IS NOT NULL AND status = 'APPROVED'"))


def downgrade() -> None:
    op.drop_index("uq_member_tree_child_side", table_name="member_registrations")
    op.drop_index("uq_member_tree_root_side", table_name="member_registrations")
    with op.batch_alter_table("member_registrations") as batch:
        batch.drop_constraint("ck_member_registrations_tree_side", type_="check")
        batch.drop_constraint("ck_member_registrations_tree_level", type_="check")
        batch.drop_index("ix_member_registrations_parent_registration_id")
        batch.drop_constraint("fk_member_reg_parent", type_="foreignkey")
        batch.drop_column("placement_side")
        batch.drop_column("tree_level")
        batch.drop_column("parent_registration_id")
