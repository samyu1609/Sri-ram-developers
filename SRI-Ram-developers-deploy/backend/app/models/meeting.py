"""Phase 22 part 2 - Leader meetings, attendance and absence follow-up.

Design (answers to the open questions, see docs/rework/PHASE_22_PART2_DECISIONS.md):
  * ``Meeting``         one definition: one-off (``recurrence='NONE'``) or weekly (``'WEEKLY'`` until ``repeat_until``).
  * ``MeetingSession``  one dated occurrence; a one-off meeting has exactly one. Attendance belongs to a session.
  * ``MeetingInvitee``  only for ``audience='SELECTED'``. ``audience='ALL_ACTIVE'`` means every ACTIVE Leader.
  * ``MeetingAttendance`` one row per (session, Leader): PRESENT / ABSENT / EXCUSED + an absence follow-up trail.

Attendance does not mutate financial records or account status. The brokerage
payout endpoint separately gates approval/payment using the latest completed
meeting attendance.
"""
from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin

RECURRENCES = ("NONE", "WEEKLY")
AUDIENCES = ("ALL_ACTIVE", "SELECTED")
MEETING_STATUSES = ("ACTIVE", "CANCELLED")
SESSION_STATUSES = ("SCHEDULED", "COMPLETED", "CANCELLED")
ATTENDANCE_STATUSES = ("PRESENT", "ABSENT", "EXCUSED")
FOLLOWUP_STATUSES = ("OPEN", "CONTACTED", "CLOSED")
MAX_WEEKLY_SESSIONS = 52


class Meeting(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "meetings"
    __table_args__ = (
        CheckConstraint("recurrence IN ('NONE','WEEKLY')", name="ck_meetings_recurrence"),
        CheckConstraint("audience IN ('ALL_ACTIVE','SELECTED')", name="ck_meetings_audience"),
        CheckConstraint("status IN ('ACTIVE','CANCELLED')", name="ck_meetings_status"),
        CheckConstraint("duration_minutes BETWEEN 5 AND 600", name="ck_meetings_duration"),
    )

    title = Column(String(200), nullable=False)
    agenda = Column(Text, nullable=True)
    location = Column(String(255), nullable=True)          # venue or an online link
    first_starts_at = Column(DateTime(timezone=True), nullable=False)
    duration_minutes = Column(Integer, nullable=False, default=60)
    recurrence = Column(String(10), nullable=False, default="NONE")
    repeat_until = Column(DateTime(timezone=True), nullable=True)      # inclusive; only for WEEKLY
    audience = Column(String(12), nullable=False, default="ALL_ACTIVE")
    status = Column(String(12), nullable=False, default="ACTIVE", index=True)
    created_by = Column(PortableUUID, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)

    sessions = relationship("MeetingSession", back_populates="meeting", order_by="MeetingSession.starts_at",
                            cascade="all, delete-orphan")
    invitees = relationship("MeetingInvitee", back_populates="meeting", cascade="all, delete-orphan")


class MeetingInvitee(Base, UUIDMixin):
    __tablename__ = "meeting_invitees"
    __table_args__ = (UniqueConstraint("meeting_id", "leader_account_id", name="uq_meeting_invitee"),)

    meeting_id = Column(PortableUUID, ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False, index=True)
    leader_account_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False, index=True)
    meeting = relationship("Meeting", back_populates="invitees")


class MeetingSession(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "meeting_sessions"
    __table_args__ = (
        UniqueConstraint("meeting_id", "starts_at", name="uq_meeting_session_start"),
        CheckConstraint("status IN ('SCHEDULED','COMPLETED','CANCELLED')", name="ck_meeting_sessions_status"),
        Index("ix_meeting_sessions_starts_status", "starts_at", "status"),
    )

    meeting_id = Column(PortableUUID, ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False, index=True)
    starts_at = Column(DateTime(timezone=True), nullable=False)
    ends_at = Column(DateTime(timezone=True), nullable=False)
    status = Column(String(12), nullable=False, default="SCHEDULED")
    attendance_marked_at = Column(DateTime(timezone=True), nullable=True)
    attendance_marked_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    minutes = Column(Text, nullable=True)                 # Phase 26: what was discussed / decided (office-written)
    minutes_updated_at = Column(DateTime(timezone=True), nullable=True)

    meeting = relationship("Meeting", back_populates="sessions")
    attendance = relationship("MeetingAttendance", back_populates="session", cascade="all, delete-orphan")


class MeetingAttendance(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "meeting_attendance"
    __table_args__ = (
        UniqueConstraint("session_id", "leader_account_id", name="uq_meeting_attendance"),
        CheckConstraint("status IN ('PRESENT','ABSENT','EXCUSED')", name="ck_meeting_attendance_status"),
        CheckConstraint("followup_status IN ('OPEN','CONTACTED','CLOSED')", name="ck_meeting_attendance_followup"),
        Index("ix_meeting_attendance_leader_status", "leader_account_id", "status"),
    )

    session_id = Column(PortableUUID, ForeignKey("meeting_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    leader_account_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False, index=True)
    status = Column(String(10), nullable=False)
    note = Column(Text, nullable=True)
    marked_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    # Follow-up trail for ABSENT rows. Informational only - it never changes money, ownership or account status.
    followup_status = Column(String(12), nullable=False, default="OPEN")
    followup_note = Column(Text, nullable=True)
    followup_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    followup_at = Column(DateTime(timezone=True), nullable=True)

    session = relationship("MeetingSession", back_populates="attendance")
