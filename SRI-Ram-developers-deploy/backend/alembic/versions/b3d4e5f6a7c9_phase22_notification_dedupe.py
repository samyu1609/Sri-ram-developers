"""Phase 22: notification de-duplication key.

Revision ID: b3d4e5f6a7c9
Revises: a2c3d4e5f6b8

``notifications.dedupe_key`` (nullable) + UNIQUE (user_id, dedupe_key). Existing rows keep NULL, which the constraint
does not restrict. Purely additive. Plain ADD COLUMN / CREATE UNIQUE INDEX (not batch mode) so SQLite does not rebuild
the table and drop triggers.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b3d4e5f6a7c9"
down_revision: Union[str, None] = "a2c3d4e5f6b8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("notifications", sa.Column("dedupe_key", sa.String(120), nullable=True))
    op.create_index("uq_notifications_user_dedupe", "notifications", ["user_id", "dedupe_key"], unique=True)
    op.create_index("ix_notifications_user_created", "notifications", ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_notifications_user_created", table_name="notifications")
    op.drop_index("uq_notifications_user_dedupe", table_name="notifications")
    op.drop_column("notifications", "dedupe_key")
