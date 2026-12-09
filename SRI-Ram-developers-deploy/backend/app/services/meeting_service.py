"""Leader meetings, invites, attendance and absence follow-up.

Attendance never changes account status or financial records directly. Brokerage
approval/payment checks the latest completed meeting attendance separately.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, Iterable, List, Optional, Sequence

from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from backend.app.core.exceptions import AppException, NotFoundException
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.meeting import (
    ATTENDANCE_STATUSES, FOLLOWUP_STATUSES, Meeting, MeetingAttendance, MeetingInvitee, MeetingSession,
)
from backend.app.services import meeting_schedule as sched
from backend.app.services import notification_service
from backend.app.services.audit_service import log_audit_event

ENTITY = "Meeting"
MAX_INVITEES = 500


def _iso(dt: Optional[datetime]) -> Optional[str]:
    return dt.isoformat() if dt else None


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


# ------------------------------------------------------------------ eligibility
def active_leader_ids(db: Session) -> List:
    return [r[0] for r in db.query(LeaderAccount.id).filter(LeaderAccount.status == "ACTIVE").all()]


def eligible_leader_ids(db: Session, meeting: Meeting) -> set:
    """Who is expected at this meeting: the chosen Leaders (still ACTIVE) or every ACTIVE Leader."""
    if meeting.audience == "ALL_ACTIVE":
        return set(active_leader_ids(db))
    chosen = [i.leader_account_id for i in meeting.invitees]
    if not chosen:
        return set()
    return {r[0] for r in db.query(LeaderAccount.id).filter(LeaderAccount.id.in_(chosen), LeaderAccount.status == "ACTIVE").all()}


def latest_commission_meeting_hold(db: Session, leader_account_id) -> Optional[dict]:
    """An explicit latest ABSENT mark blocks brokerage approval/payment until a later PRESENT/EXCUSED mark."""
    row = (db.query(MeetingAttendance, MeetingSession, Meeting)
           .join(MeetingSession, MeetingSession.id == MeetingAttendance.session_id)
           .join(Meeting, Meeting.id == MeetingSession.meeting_id)
           .filter(MeetingAttendance.leader_account_id == leader_account_id,
                   Meeting.status == "ACTIVE", MeetingSession.status == "COMPLETED")
           .order_by(MeetingSession.starts_at.desc(), MeetingAttendance.created_at.desc()).first())
    if not row or row[0].status != "ABSENT":
        return None
    attendance, session, meeting = row
    return {"meeting_id": str(meeting.id), "title": meeting.title,
            "starts_at": _iso(session.starts_at), "attendance_id": str(attendance.id)}


# ------------------------------------------------------------------ create / cancel
def create_meeting(db: Session, *, actor, title: str, agenda: Optional[str], location: Optional[str], first_starts_at: datetime,
                   duration_minutes: int, recurrence: str, repeat_until: Optional[datetime], audience: str,
                   leader_ids: Sequence, ip: Optional[str]) -> Meeting:
    try:
        starts = sched.session_starts(first_starts_at, recurrence, repeat_until)
    except sched.ScheduleError as exc:
        raise AppException(str(exc), 422, "BAD_MEETING_SCHEDULE")
    now = datetime.now(timezone.utc)
    if starts[0] < now:
        raise AppException("The first session must be in the future", 422, "MEETING_IN_PAST")

    chosen: List = []
    if audience == "SELECTED":
        chosen = list(dict.fromkeys(leader_ids or []))
        if not chosen or len(chosen) > MAX_INVITEES:
            raise AppException(f"Choose between 1 and {MAX_INVITEES} Leaders", 422, "BAD_INVITEES")
        ok = {r[0] for r in db.query(LeaderAccount.id).filter(LeaderAccount.id.in_(chosen), LeaderAccount.status == "ACTIVE").all()}
        if ok != set(chosen):
            raise AppException("Every invited Leader must exist and be ACTIVE", 422, "BAD_INVITEES")
    elif leader_ids:
        raise AppException("leader_ids is only allowed when audience is SELECTED", 422, "BAD_INVITEES")

    first = sched.as_aware(first_starts_at).astimezone(timezone.utc)
    m = Meeting(title=title.strip(), agenda=(agenda or "").strip() or None, location=(location or "").strip() or None,
                first_starts_at=first, duration_minutes=duration_minutes, recurrence=recurrence,
                repeat_until=sched.as_aware(repeat_until).astimezone(timezone.utc) if repeat_until else None,
                audience=audience, status="ACTIVE", created_by=actor.id)
    from datetime import timedelta
    m.sessions = [MeetingSession(starts_at=s, ends_at=s + timedelta(minutes=duration_minutes), status="SCHEDULED") for s in starts]
    m.invitees = [MeetingInvitee(leader_account_id=i) for i in chosen]
    db.add(m)
    db.flush()

    recipients = db.query(LeaderAccount).filter(LeaderAccount.id.in_(chosen if audience == "SELECTED" else active_leader_ids(db))).all()
    when = sched.as_aware(starts[0]).astimezone(sched.IST).strftime("%d-%m-%Y %H:%M IST")
    for acct in recipients:
        notification_service.create_notification(
            db, acct.user_id, "New meeting", f"{m.title} - {when}" + (" (weekly)" if recurrence == "WEEKLY" else ""),
            "MEETING", dedupe_key=f"meeting:{m.id}:invited")
    log_audit_event(db, user_id=actor.id, action="MEETING_CREATED", entity_name=ENTITY, entity_id=m.id,
                    new_values={"title": m.title, "recurrence": recurrence, "sessions": len(starts), "audience": audience,
                                "invitees": len(chosen)}, ip_address=ip)
    return m


def get_meeting(db: Session, meeting_id) -> Meeting:
    m = db.query(Meeting).options(joinedload(Meeting.sessions), joinedload(Meeting.invitees)).filter(Meeting.id == meeting_id).first()
    if m is None:
        raise NotFoundException("Meeting not found")
    return m


def get_session(db: Session, session_id) -> MeetingSession:
    s = db.get(MeetingSession, session_id)
    if s is None:
        raise NotFoundException("Meeting session not found")
    return s


def cancel_meeting(db: Session, *, actor, meeting: Meeting, ip: Optional[str]) -> int:
    """Cancels the meeting and every session that has not been completed. Completed sessions keep their attendance."""
    meeting.status = "CANCELLED"
    n = 0
    for s in meeting.sessions:
        if s.status == "SCHEDULED":
            s.status, n = "CANCELLED", n + 1
    for lid in eligible_leader_ids(db, meeting):
        acct = db.get(LeaderAccount, lid)
        notification_service.create_notification(db, acct.user_id, "Meeting cancelled", meeting.title, "MEETING",
                                                 dedupe_key=f"meeting:{meeting.id}:cancelled")
    log_audit_event(db, user_id=actor.id, action="MEETING_CANCELLED", entity_name=ENTITY, entity_id=meeting.id,
                    new_values={"sessions_cancelled": n}, ip_address=ip)
    return n


def cancel_session(db: Session, *, actor, session: MeetingSession, ip: Optional[str]) -> None:
    if session.status != "SCHEDULED":
        raise AppException("Only a scheduled session can be cancelled", 409, "SESSION_NOT_CANCELLABLE")
    session.status = "CANCELLED"
    for lid in eligible_leader_ids(db, session.meeting):
        acct = db.get(LeaderAccount, lid)
        notification_service.create_notification(db, acct.user_id, "Meeting session cancelled", session.meeting.title, "MEETING",
                                                 dedupe_key=f"meeting-session:{session.id}:cancelled")
    log_audit_event(db, user_id=actor.id, action="MEETING_SESSION_CANCELLED", entity_name=ENTITY, entity_id=session.id, ip_address=ip)


# ------------------------------------------------------------------ attendance
def set_minutes(db: Session, *, actor, session: MeetingSession, minutes: str, ip: Optional[str]) -> dict:
    """Office-written minutes of one session. Can be corrected later; every change is audited."""
    if session.status == "CANCELLED":
        raise AppException("A cancelled session has no minutes", 409, "SESSION_CANCELLED")
    if not sched.can_mark_attendance(session.starts_at, datetime.now(timezone.utc)):
        raise AppException("Minutes can only be written after the session has started", 409, "SESSION_NOT_STARTED")
    text = (minutes or "").strip()
    if not text:
        raise AppException("Minutes cannot be empty", 422, "MINUTES_EMPTY")
    old = session.minutes
    session.minutes, session.minutes_updated_at = text[:8000], datetime.now(timezone.utc)
    log_audit_event(db, user_id=actor.id, action="MEETING_MINUTES_SAVED", entity_name=ENTITY, entity_id=session.id,
                    old_values={"had_minutes": old is not None}, new_values={"length": len(session.minutes)}, ip_address=ip)
    db.commit()
    return session_out(session)


def mark_attendance(db: Session, *, actor, session: MeetingSession, entries: Iterable[dict], ip: Optional[str]) -> dict:
    """Upsert one row per Leader. Rows not mentioned stay UNMARKED - nobody is ever auto-marked absent."""
    if session.status == "CANCELLED":
        raise AppException("A cancelled session has no attendance", 409, "SESSION_CANCELLED")
    if session.meeting.status == "CANCELLED":
        raise AppException("A cancelled meeting has no attendance", 409, "MEETING_CANCELLED")
    if not sched.can_mark_attendance(session.starts_at, datetime.now(timezone.utc)):
        raise AppException("Attendance can only be marked after the session has started", 409, "SESSION_NOT_STARTED")
    entries = list(entries)
    ids = [e["leader_account_id"] for e in entries]
    if len(set(ids)) != len(ids):
        raise AppException("A Leader appears more than once", 422, "DUPLICATE_LEADER")
    eligible = eligible_leader_ids(db, session.meeting)
    existing_rows = {a.leader_account_id: a for a in session.attendance}
    # An already-recorded Leader may be corrected even if no longer ACTIVE; anyone new must currently be eligible.
    for lid in ids:
        if lid not in eligible and lid not in existing_rows:
            raise AppException("A listed Leader is not an invitee of this meeting", 422, "NOT_AN_INVITEE")
    now = datetime.now(timezone.utc)
    changed = 0
    for e in entries:
        if e["status"] not in ATTENDANCE_STATUSES:
            raise AppException("Invalid attendance status", 422, "BAD_STATUS")
        row = existing_rows.get(e["leader_account_id"])
        note = (e.get("note") or "").strip()[:1000] or None
        if row is None:
            row = MeetingAttendance(session_id=session.id, leader_account_id=e["leader_account_id"], status=e["status"], note=note,
                                    marked_by=actor.id, followup_status="OPEN" if e["status"] == "ABSENT" else "CLOSED")
            db.add(row)
            existing_rows[e["leader_account_id"]] = row
        else:
            if row.status != e["status"]:
                row.followup_status = "OPEN" if e["status"] == "ABSENT" else "CLOSED"
            row.status, row.note, row.marked_by = e["status"], note, actor.id
        changed += 1
    session.status = "COMPLETED"
    session.attendance_marked_at, session.attendance_marked_by = now, actor.id
    db.flush()
    for e in entries:
        if e["status"] == "ABSENT":
            acct = db.get(LeaderAccount, e["leader_account_id"])
            notification_service.create_notification(
                db, acct.user_id, "Meeting missed", f"You were marked absent from {session.meeting.title}. The office may contact you.",
                "MEETING", dedupe_key=f"meeting-session:{session.id}:absent")
    log_audit_event(db, user_id=actor.id, action="MEETING_ATTENDANCE_MARKED", entity_name=ENTITY, entity_id=session.id,
                    new_values={"entries": changed, "absent": sum(1 for e in entries if e["status"] == "ABSENT")}, ip_address=ip)
    return {"marked": changed, "unmarked": len(eligible - set(existing_rows))}


def update_followup(db: Session, *, actor, attendance_id, status: str, note: Optional[str], ip: Optional[str]) -> MeetingAttendance:
    if status not in FOLLOWUP_STATUSES:
        raise AppException("Invalid follow-up status", 422, "BAD_STATUS")
    row = db.get(MeetingAttendance, attendance_id)
    if row is None:
        raise NotFoundException("Attendance record not found")
    if row.status != "ABSENT":
        raise AppException("Follow-up applies only to absences", 409, "NOT_ABSENT")
    row.followup_status, row.followup_note = status, (note or "").strip()[:1000] or None
    row.followup_by, row.followup_at = actor.id, datetime.now(timezone.utc)
    log_audit_event(db, user_id=actor.id, action="MEETING_FOLLOWUP_UPDATED", entity_name=ENTITY, entity_id=row.id,
                    new_values={"followup_status": status}, ip_address=ip)
    return row


# ------------------------------------------------------------------ output shapes
def meeting_out(m: Meeting, *, with_sessions: bool = True) -> dict:
    out = {"id": str(m.id), "title": m.title, "agenda": m.agenda, "location": m.location, "status": m.status,
           "recurrence": m.recurrence, "repeat_until": _iso(m.repeat_until), "audience": m.audience,
           "duration_minutes": m.duration_minutes, "first_starts_at": _iso(m.first_starts_at),
           "invitee_count": len(m.invitees) if m.audience == "SELECTED" else None, "session_count": len(m.sessions)}
    if with_sessions:
        out["sessions"] = [session_out(s) for s in m.sessions]
    return out


def session_out(s: MeetingSession) -> dict:
    return {"id": str(s.id), "starts_at": _iso(s.starts_at), "ends_at": _iso(s.ends_at), "status": s.status,
            "attendance_marked_at": _iso(s.attendance_marked_at), "minutes": s.minutes,
            "minutes_updated_at": _iso(s.minutes_updated_at)}


def session_detail(db: Session, s: MeetingSession) -> dict:
    """Admin view: every expected Leader with their mark (or null = not yet marked). No contact details."""
    eligible = eligible_leader_ids(db, s.meeting)
    by_leader = {a.leader_account_id: a for a in s.attendance}
    ids = eligible | set(by_leader)
    accts = {a.id: a for a in db.query(LeaderAccount).options(joinedload(LeaderAccount.user)).filter(LeaderAccount.id.in_(ids)).all()} if ids else {}
    rows = []
    for lid in sorted(ids, key=lambda i: (accts[i].login_id if i in accts else "")):
        a, acct = by_leader.get(lid), accts.get(lid)
        rows.append({"leader_account_id": str(lid), "leader_id": acct.login_id if acct else None, "reference_id": acct.reference_id if acct else None,
                     "full_name": acct.user.full_name if acct and acct.user else None,
                     "attendance_id": str(a.id) if a else None, "status": a.status if a else None, "note": a.note if a else None,
                     "followup_status": a.followup_status if a and a.status == "ABSENT" else None,
                     "followup_note": a.followup_note if a and a.status == "ABSENT" else None})
    return {"meeting": meeting_out(s.meeting, with_sessions=False), "session": session_out(s), "leaders": rows,
            "summary": {"expected": len(eligible), "present": sum(1 for a in by_leader.values() if a.status == "PRESENT"),
                        "absent": sum(1 for a in by_leader.values() if a.status == "ABSENT"),
                        "excused": sum(1 for a in by_leader.values() if a.status == "EXCUSED"),
                        "unmarked": len(eligible - set(by_leader))}}


def followup_queue(db: Session, *, status: Optional[str], page: int, page_size: int):
    q = (db.query(MeetingAttendance, MeetingSession, Meeting, LeaderAccount)
         .join(MeetingSession, MeetingSession.id == MeetingAttendance.session_id)
         .join(Meeting, Meeting.id == MeetingSession.meeting_id)
         .join(LeaderAccount, LeaderAccount.id == MeetingAttendance.leader_account_id)
         .filter(MeetingAttendance.status == "ABSENT"))
    if status:
        q = q.filter(MeetingAttendance.followup_status == status)
    total = q.count()
    rows = q.order_by(MeetingSession.starts_at.desc(), MeetingAttendance.id).offset((page - 1) * page_size).limit(page_size).all()
    items = [{"attendance_id": str(a.id), "session_id": str(s.id), "meeting_title": m.title, "starts_at": _iso(s.starts_at),
              "leader_id": acct.login_id, "reference_id": acct.reference_id, "full_name": acct.user.full_name if acct.user else None,
              "followup_status": a.followup_status, "followup_note": a.followup_note, "note": a.note} for a, s, m, acct in rows]
    return items, total


# ------------------------------------------------------------------ Leader's own view and dashboard block
def leader_meetings(db: Session, acct: LeaderAccount, *, limit: int = 20) -> dict:
    """Sessions this Leader is invited to (own scope from the token) + their own attendance. Nothing about other Leaders."""
    now = datetime.now(timezone.utc)
    invited = db.query(MeetingInvitee.meeting_id).filter(MeetingInvitee.leader_account_id == acct.id)
    base = (db.query(MeetingSession).join(Meeting, Meeting.id == MeetingSession.meeting_id)
            .options(joinedload(MeetingSession.meeting))
            .filter(Meeting.status == "ACTIVE", MeetingSession.status != "CANCELLED"))
    if acct.status == "ACTIVE":
        base = base.filter(or_(Meeting.audience == "ALL_ACTIVE", Meeting.id.in_(invited)))
    else:
        base = base.filter(Meeting.id.in_(invited))     # a suspended Leader still sees what they were personally invited to
    upcoming = base.filter(MeetingSession.starts_at >= now).order_by(MeetingSession.starts_at).limit(limit).all()
    own = {a.session_id: a for a in db.query(MeetingAttendance).filter(MeetingAttendance.leader_account_id == acct.id).all()}
    past = base.filter(MeetingSession.starts_at < now).order_by(MeetingSession.starts_at.desc()).limit(limit).all()
    counts = {k: 0 for k in ATTENDANCE_STATUSES}
    for st, n in db.query(MeetingAttendance.status, func.count()).filter(MeetingAttendance.leader_account_id == acct.id).group_by(MeetingAttendance.status).all():
        counts[st] = int(n)

    def row(s: MeetingSession) -> dict:
        a = own.get(s.id)
        return {**session_out(s), "meeting_title": s.meeting.title, "agenda": s.meeting.agenda, "location": s.meeting.location,
                "my_attendance": a.status if a else None}
    return {"available": True, "upcoming": [row(s) for s in upcoming], "past": [row(s) for s in past],
            "my_attendance_counts": counts}
