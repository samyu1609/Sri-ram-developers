"""Phase 22 part 2: Leader meetings, sessions, invitees, attendance + absence follow-up.

Revision ID: c4d5e6f7a8b9
Revises: b3d4e5f6a7c9

Additive only: four new tables. No existing table, column or row is touched. Nothing here references commission,
brokerage or portfolio ownership (absence must never affect them).
Written against the SQLAlchemy model; the SQLite path is exercised by tests, the PostgreSQL path is NOT yet executed.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c4d5e6f7a8b9"
down_revision: Union[str, None] = "b3d4e5f6a7c9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _ts():
    return [sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False)]


def upgrade() -> None:
    op.create_table(
        "meetings",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("agenda", sa.Text),
        sa.Column("location", sa.String(255)),
        sa.Column("first_starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("duration_minutes", sa.Integer, nullable=False),
        sa.Column("recurrence", sa.String(10), nullable=False),
        sa.Column("repeat_until", sa.DateTime(timezone=True)),
        sa.Column("audience", sa.String(12), nullable=False),
        sa.Column("status", sa.String(12), nullable=False),
        sa.Column("created_by", sa.Uuid, sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        *_ts(),
        sa.CheckConstraint("recurrence IN ('NONE','WEEKLY')", name="ck_meetings_recurrence"),
        sa.CheckConstraint("audience IN ('ALL_ACTIVE','SELECTED')", name="ck_meetings_audience"),
        sa.CheckConstraint("status IN ('ACTIVE','CANCELLED')", name="ck_meetings_status"),
        sa.CheckConstraint("duration_minutes BETWEEN 5 AND 600", name="ck_meetings_duration"),
    )
    op.create_index("ix_meetings_id", "meetings", ["id"])
    op.create_index("ix_meetings_status", "meetings", ["status"])
    op.create_index("ix_meetings_created_by", "meetings", ["created_by"])

    op.create_table(
        "meeting_invitees",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("meeting_id", sa.Uuid, sa.ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("leader_account_id", sa.Uuid, sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.UniqueConstraint("meeting_id", "leader_account_id", name="uq_meeting_invitee"),
    )
    op.create_index("ix_meeting_invitees_id", "meeting_invitees", ["id"])
    op.create_index("ix_meeting_invitees_meeting_id", "meeting_invitees", ["meeting_id"])
    op.create_index("ix_meeting_invitees_leader_account_id", "meeting_invitees", ["leader_account_id"])

    op.create_table(
        "meeting_sessions",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("meeting_id", sa.Uuid, sa.ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(12), nullable=False),
        sa.Column("attendance_marked_at", sa.DateTime(timezone=True)),
        sa.Column("attendance_marked_by", sa.Uuid, sa.ForeignKey("users.id", ondelete="SET NULL")),
        *_ts(),
        sa.UniqueConstraint("meeting_id", "starts_at", name="uq_meeting_session_start"),
        sa.CheckConstraint("status IN ('SCHEDULED','COMPLETED','CANCELLED')", name="ck_meeting_sessions_status"),
    )
    op.create_index("ix_meeting_sessions_id", "meeting_sessions", ["id"])
    op.create_index("ix_meeting_sessions_meeting_id", "meeting_sessions", ["meeting_id"])
    op.create_index("ix_meeting_sessions_starts_status", "meeting_sessions", ["starts_at", "status"])

    op.create_table(
        "meeting_attendance",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("session_id", sa.Uuid, sa.ForeignKey("meeting_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("leader_account_id", sa.Uuid, sa.ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("status", sa.String(10), nullable=False),
        sa.Column("note", sa.Text),
        sa.Column("marked_by", sa.Uuid, sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("followup_status", sa.String(12), nullable=False),
        sa.Column("followup_note", sa.Text),
        sa.Column("followup_by", sa.Uuid, sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("followup_at", sa.DateTime(timezone=True)),
        *_ts(),
        sa.UniqueConstraint("session_id", "leader_account_id", name="uq_meeting_attendance"),
        sa.CheckConstraint("status IN ('PRESENT','ABSENT','EXCUSED')", name="ck_meeting_attendance_status"),
        sa.CheckConstraint("followup_status IN ('OPEN','CONTACTED','CLOSED')", name="ck_meeting_attendance_followup"),
    )
    op.create_index("ix_meeting_attendance_id", "meeting_attendance", ["id"])
    op.create_index("ix_meeting_attendance_session_id", "meeting_attendance", ["session_id"])
    op.create_index("ix_meeting_attendance_leader_account_id", "meeting_attendance", ["leader_account_id"])
    op.create_index("ix_meeting_attendance_leader_status", "meeting_attendance", ["leader_account_id", "status"])


def downgrade() -> None:
    op.drop_table("meeting_attendance")
    op.drop_table("meeting_sessions")
    op.drop_table("meeting_invitees")
    op.drop_table("meetings")
