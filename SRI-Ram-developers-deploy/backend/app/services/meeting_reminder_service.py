"""Phase 25 part 4C - meeting reminders for Leaders.

``run_reminders`` is idempotent and safe to call from a scheduler every few minutes (``backend/scripts/send_meeting_reminders.py``)
or from the Admin button. For every SCHEDULED session of an ACTIVE meeting that starts within the largest reminder window
it sends ONE in-app notification per expected Leader for the tightest window that has opened (default 24 h and 1 h before).
A reminder that was missed entirely (job down) is not sent late for an older window. ``dedupe_key`` makes retries harmless.
E-mail / SMS delivery is not sent from here; it needs a configured provider.
"""
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from sqlalchemy.orm import Session, joinedload

from backend.app.core.config import settings
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.meeting import Meeting, MeetingSession
from backend.app.services import meeting_schedule as sched
from backend.app.services import meeting_service as ms
from backend.app.services import notification_service


def reminder_hours() -> List[int]:
    return sorted({int(h) for h in settings.MEETING_REMINDER_HOURS.split(",") if h.strip()})


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def run_reminders(db: Session, now: Optional[datetime] = None) -> dict:
    now = _utc(now) if now else datetime.now(timezone.utc)
    hours = reminder_hours()
    horizon = now + timedelta(hours=max(hours))
    sessions = (db.query(MeetingSession).join(Meeting, Meeting.id == MeetingSession.meeting_id)
                .options(joinedload(MeetingSession.meeting).joinedload(Meeting.invitees))
                .filter(Meeting.status == "ACTIVE", MeetingSession.status == "SCHEDULED",
                        MeetingSession.starts_at > now, MeetingSession.starts_at <= horizon)
                .order_by(MeetingSession.starts_at).all())
    created = skipped = 0
    touched = 0
    for s in sessions:
        starts = _utc(s.starts_at)
        window = next((h for h in hours if starts - timedelta(hours=h) <= now), None)   # tightest window already open
        if window is None:
            continue
        touched += 1
        when = starts.astimezone(sched.IST).strftime("%d-%m-%Y %H:%M IST")
        where = f" at {s.meeting.location}" if s.meeting.location else ""
        left = "in about an hour" if window == 1 else f"in {window} hours"
        for lid in ms.eligible_leader_ids(db, s.meeting):
            acct = db.get(LeaderAccount, lid)
            if acct is None:
                continue
            ok = notification_service.create_notification(
                db, acct.user_id, "Meeting reminder",
                f"{s.meeting.title} starts {left} - {when}{where}. Attendance is marked by the office.", "MEETING",
                dedupe_key=f"meeting-session:{s.id}:remind:{window}")
            created, skipped = (created + 1, skipped) if ok else (created, skipped + 1)
    return {"sessions": touched, "reminders_created": created, "already_sent": skipped, "windows_hours": hours}
