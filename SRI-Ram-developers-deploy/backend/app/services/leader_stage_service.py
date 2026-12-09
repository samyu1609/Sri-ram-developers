"""Phase 25 part 4C - Leader "next stage" rule.

The business answer was not given, so this is an explicit, configurable DEFAULT (confirm with the business):

  A Leader at stage ``n`` (1 = new) may move to stage ``n + 1`` when ALL of these are true
    1. Leader account is ACTIVE, KYC is VERIFIED and (if LEADER_FEE_REQUIRED) the joining fee is VERIFIED.
    2. Tree level ``n`` of the Leader's APPROVED binary tree is filled to at least LEADER_STAGE_LEVEL_FILL_PERCENT
       of its ``2 ** n`` slots (stage 1 -> level 1, stage 2 -> level 2 ...).
    3. Attendance in the last LEADER_STAGE_ATTENDANCE_WINDOW completed meetings is at least
       LEADER_STAGE_MIN_ATTENDANCE_PERCENT. EXCUSED meetings are left out; with no completed meeting yet the check passes.
    4. An Admin confirms the promotion (nothing is promoted automatically). The server re-evaluates at that moment.

Stage never goes down and never skips. It carries no money: commission is a separate, legally gated module.
"""
from decimal import Decimal
from typing import List, Optional
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException
from backend.app.models.auth import User
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.leader_stage import LeaderStagePromotion
from backend.app.models.meeting import Meeting, MeetingAttendance, MeetingSession
from backend.app.models.member_onboarding import MemberRegistration
from backend.app.services import leader_fee_service, notification_service
from backend.app.services.audit_service import log_audit_event

ENTITY = "leader_stage_promotions"


def current_stage(db: Session, leader_id) -> int:
    top = db.query(func.max(LeaderStagePromotion.to_stage)).filter(LeaderStagePromotion.leader_account_id == leader_id).scalar()
    return int(top or 1)


def attendance_stats(db: Session, leader_id) -> dict:
    rows = (db.query(MeetingAttendance.status)
            .join(MeetingSession, MeetingSession.id == MeetingAttendance.session_id)
            .join(Meeting, Meeting.id == MeetingSession.meeting_id)
            .filter(MeetingAttendance.leader_account_id == leader_id, MeetingSession.status == "COMPLETED", Meeting.status == "ACTIVE")
            .order_by(MeetingSession.starts_at.desc()).limit(settings.LEADER_STAGE_ATTENDANCE_WINDOW).all())
    present = sum(1 for (s,) in rows if s == "PRESENT")
    absent = sum(1 for (s,) in rows if s == "ABSENT")
    excused = sum(1 for (s,) in rows if s == "EXCUSED")
    counted = present + absent
    pct = None if counted == 0 else int(Decimal(present * 100) / Decimal(counted))
    return {"considered": len(rows), "present": present, "absent": absent, "excused": excused, "percent": pct}


def level_counts(db: Session, leader_id) -> dict:
    per = {lv: 0 for lv in range(1, 8)}
    for lv, n in (db.query(MemberRegistration.tree_level, func.count())
                  .filter(MemberRegistration.leader_account_id == leader_id, MemberRegistration.status == "APPROVED")
                  .group_by(MemberRegistration.tree_level).all()):
        if lv in per:
            per[int(lv)] = int(n)
    return per


def evaluate(db: Session, acct: LeaderAccount) -> dict:
    stage = current_stage(db, acct.id)
    top = settings.LEADER_MAX_STAGE
    checks: List[dict] = []

    def add(code: str, ok: bool, detail: str) -> None:
        checks.append({"code": code, "ok": bool(ok), "detail": detail})

    add("ACCOUNT_ACTIVE", acct.status == "ACTIVE", f"Account status is {acct.status}")
    add("KYC_VERIFIED", acct.kyc_status == "VERIFIED", f"KYC is {acct.kyc_status}")
    if settings.LEADER_FEE_REQUIRED:
        add("FEE_VERIFIED", leader_fee_service.has_verified_fee(db, acct.id), "Joining fee verified" if leader_fee_service.has_verified_fee(db, acct.id)
            else "Joining fee is not verified")

    levels = level_counts(db, acct.id)
    lvl = min(stage, 7)
    slots = 2 ** lvl
    need = -(-slots * settings.LEADER_STAGE_LEVEL_FILL_PERCENT // 100)          # ceiling
    add("LEVEL_FILLED", levels[lvl] >= need, f"Level {lvl}: {levels[lvl]} of {need} required ({slots} slots)")

    att = attendance_stats(db, acct.id)
    need_pct = settings.LEADER_STAGE_MIN_ATTENDANCE_PERCENT
    if att["percent"] is None:
        add("ATTENDANCE", True, "No completed meeting yet to judge")
    else:
        add("ATTENDANCE", att["percent"] >= need_pct, f"Attendance {att['percent']}% (needs {need_pct}%) over the last {att['considered']} meetings")

    at_top = stage >= top
    eligible = (not at_top) and all(c["ok"] for c in checks)
    return {"stage": stage, "max_stage": top, "next_stage": None if at_top else stage + 1, "at_top": at_top, "eligible": eligible,
            "checks": checks, "levels": [{"level": lv, "filled": levels[lv], "slots": 2 ** lv} for lv in range(1, 8)], "attendance": att,
            "rule": {"level_fill_percent": settings.LEADER_STAGE_LEVEL_FILL_PERCENT, "min_attendance_percent": need_pct,
                     "attendance_window": settings.LEADER_STAGE_ATTENDANCE_WINDOW}}


def history(db: Session, leader_id) -> List[dict]:
    rows = (db.query(LeaderStagePromotion).filter(LeaderStagePromotion.leader_account_id == leader_id)
            .order_by(LeaderStagePromotion.to_stage).all())
    return [{"id": str(r.id), "from_stage": r.from_stage, "to_stage": r.to_stage, "note": r.note,
             "promoted_by": str(r.promoted_by) if r.promoted_by else None,
             "created_at": r.created_at.isoformat() if r.created_at else None} for r in rows]


def promote(db: Session, actor: User, acct: LeaderAccount, note: Optional[str], ip: Optional[str]) -> dict:
    db.query(LeaderAccount).filter(LeaderAccount.id == acct.id).with_for_update().first()     # serialise two Admins
    ev = evaluate(db, acct)
    if ev["at_top"]:
        raise AppException("This Leader is already at the highest stage.", 409, "STAGE_AT_TOP")
    if not ev["eligible"]:
        failed = [c for c in ev["checks"] if not c["ok"]]
        raise AppException("The Leader does not meet the stage rule yet: " + "; ".join(c["detail"] for c in failed),
                           409, "STAGE_NOT_ELIGIBLE", details={"failed": failed})
    row = LeaderStagePromotion(leader_account_id=acct.id, from_stage=ev["stage"], to_stage=ev["stage"] + 1, checks=ev["checks"],
                               note=(note or "").strip() or None, promoted_by=actor.id)
    db.add(row)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise AppException("This Leader was just promoted by someone else.", 409, "STAGE_ALREADY_PROMOTED")
    log_audit_event(db, user_id=actor.id, action="LEADER_STAGE_PROMOTED", entity_name=ENTITY, entity_id=row.id,
                    old_values={"stage": ev["stage"]}, new_values={"stage": ev["stage"] + 1, "leader_id": str(acct.id)}, ip_address=ip)
    notification_service.create_notification(db, acct.user_id, "Stage updated", f"You are now at stage {ev['stage'] + 1}.", "INFO",
                                             dedupe_key=f"leader-stage:{acct.id}:{ev['stage'] + 1}")
    db.commit()
    return {**evaluate(db, acct), "history": history(db, acct.id)}


def overview(db: Session, acct: LeaderAccount) -> dict:
    return {**evaluate(db, acct), "history": history(db, acct.id)}
