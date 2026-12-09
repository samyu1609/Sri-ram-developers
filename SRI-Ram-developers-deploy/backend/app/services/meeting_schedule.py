"""Phase 22 part 2 - pure scheduling rules for Leader meetings (no database, no framework; unit-testable anywhere)."""
from datetime import datetime, timedelta, timezone
from typing import List, Optional

IST = timezone(timedelta(hours=5, minutes=30))
MAX_WEEKLY_SESSIONS = 52


class ScheduleError(ValueError):
    """Bad meeting schedule. The endpoint turns this into a 422."""


def as_aware(dt: datetime) -> datetime:
    """A naive datetime from a form is read as India time; an aware one is kept."""
    return dt.replace(tzinfo=IST) if dt.tzinfo is None else dt


def session_starts(first: datetime, recurrence: str, repeat_until: Optional[datetime]) -> List[datetime]:
    """Start instants (UTC) of every session. NONE -> exactly one. WEEKLY -> every 7 days from ``first`` up to and
    including ``repeat_until``, at most 52 sessions. India has no daylight saving, so the IST wall-clock time is stable."""
    first = as_aware(first)
    if recurrence == "NONE":
        if repeat_until is not None:
            raise ScheduleError("repeat_until is only allowed for weekly meetings")
        return [first.astimezone(timezone.utc)]
    if recurrence != "WEEKLY":
        raise ScheduleError("recurrence must be NONE or WEEKLY")
    if repeat_until is None:
        raise ScheduleError("A weekly meeting needs repeat_until")
    until = as_aware(repeat_until)
    if until < first:
        raise ScheduleError("repeat_until must not be before the first session")
    out: List[datetime] = []
    cur = first.astimezone(IST)
    while cur <= until:
        out.append(cur.astimezone(timezone.utc))
        if len(out) > MAX_WEEKLY_SESSIONS:
            raise ScheduleError(f"A weekly meeting may have at most {MAX_WEEKLY_SESSIONS} sessions; shorten repeat_until")
        cur = cur + timedelta(days=7)
    return out


def can_mark_attendance(starts_at: datetime, now: datetime) -> bool:
    """Attendance can only be recorded once the session has started."""
    s = starts_at if starts_at.tzinfo else starts_at.replace(tzinfo=timezone.utc)
    return s <= now
