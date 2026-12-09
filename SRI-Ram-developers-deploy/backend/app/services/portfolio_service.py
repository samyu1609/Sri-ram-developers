"""Phase 20 - Leader Customer Portfolio, Member self-view and Admin Master View.

Ownership model (NOT a tree): ``MemberRegistration.leader_account_id`` is the single owner of a customer.
  * Every Leader query is scoped by the caller's own LeaderAccount id, derived from the authenticated user.
    No client-supplied id can widen the scope; a foreign or unknown id both answer "not found" (404).
  * Members only ever query by their own user id. No endpoint accepts a member/user id from the client.
  * Ownership changes only through ``reassign_customer`` (Admin permission + reason + approval reference) and
    always writes an append-only ledger row plus an audit entry in the same transaction.
  * Nothing here reads or returns Aadhaar, PAN, bank, password, token or document file locations.
"""
import re
import uuid
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from typing import Dict, Iterable, List, Optional, Tuple

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Query, Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException, ConflictException, ForbiddenException, NotFoundException
from backend.app.models.auth import User
from backend.app.models.construction import ConstructionProject
from backend.app.models.document_record import DocumentRecord
from backend.app.models.enquiry import Enquiry
from backend.app.models.financial import FinancialTransaction, Payment
from backend.app.models.land import LandRecord, LayoutProject
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.member_onboarding import CAPACITY_STATUSES, MemberRegistration
from backend.app.models.membership import BuyerProfile
from backend.app.models.portfolio import CustomerReassignment
from backend.app.models.site_visit import SiteVisit
from backend.app.models.soil import EstateAddonProject, SoilTestRequest
from backend.app.schemas.member_onboarding import mask_email, mask_mobile
from backend.app.services.audit_service import log_audit_event
from backend.app.services.registration_workflow_service import notify_user

ENTITY = "member_registrations"
ALL_STATUSES = ("DRAFT", "PENDING_APPROVAL", "APPROVED", "REJECTED", "WITHDRAWN")
# Onboarding-KYC view of the registration state (what the Leader/Admin can filter on).
KYC_OF_STATUS = {"DRAFT": "PENDING", "PENDING_APPROVAL": "UNDER_REVIEW", "APPROVED": "VERIFIED",
                 "REJECTED": "REJECTED", "WITHDRAWN": "WITHDRAWN"}
STATUSES_OF_KYC: Dict[str, Tuple[str, ...]] = {}
for _s, _k in KYC_OF_STATUS.items():
    STATUSES_OF_KYC.setdefault(_k, tuple())
    STATUSES_OF_KYC[_k] = STATUSES_OF_KYC[_k] + (_s,)
DETAIL_LIST_LIMIT = 20


@dataclass
class Filters:
    q: Optional[str] = None
    status: Optional[str] = None
    kyc_status: Optional[str] = None
    date_from: Optional[date] = None
    date_to: Optional[date] = None
    leader_id: Optional[uuid.UUID] = None      # honoured for Admin only; the Leader path overrides it

    def as_audit(self) -> dict:
        return {k: (str(v) if v is not None else None) for k, v in self.__dict__.items() if v not in (None, "")}


# ------------------------------------------------------------------ helpers
def _like(term: str) -> str:
    return "%" + term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"


def _utc_day_start(d: date) -> datetime:
    return datetime.combine(d, time.min, tzinfo=timezone.utc)


def paginate(q: Query, page: int, page_size: int):
    total = q.order_by(None).count()
    return q.offset((page - 1) * page_size).limit(page_size).all(), total


def apply_filters(q: Query, f: Filters) -> Query:
    if f.status:
        q = q.filter(MemberRegistration.status == f.status)
    if f.kyc_status:
        q = q.filter(MemberRegistration.status.in_(STATUSES_OF_KYC.get(f.kyc_status, ("__none__",))))
    if f.date_from:
        q = q.filter(MemberRegistration.created_at >= _utc_day_start(f.date_from))
    if f.date_to:
        q = q.filter(MemberRegistration.created_at < _utc_day_start(f.date_to) + timedelta(days=1))
    term = (f.q or "").strip()
    if term:
        conds = [MemberRegistration.member_login_id.ilike(_like(term), escape="\\"),
                 MemberRegistration.full_name.ilike(_like(term), escape="\\")]
        digits = re.sub(r"\D", "", term)
        if len(digits) >= 4:                                    # mobile search, digits only
            conds.append(MemberRegistration.mobile.contains(digits))
        q = q.filter(or_(*conds))
    return q


def onboarding_progress(r: MemberRegistration) -> dict:
    approved = r.status == "APPROVED"
    steps = {
        "details_submitted": True,
        "mobile_verified": r.mobile_verified_at is not None,
        "email_verified": r.email_verified_at is not None,
        "password_set": approved or r.password_hash is not None,
        "consent_accepted": r.consent_accepted_at is not None,
        "admin_approved": approved,
    }
    done = sum(1 for v in steps.values() if v)
    return {"percent": round(100 * done / len(steps)), "steps": steps}


def customer_row(r: MemberRegistration, leader: Optional[LeaderAccount] = None) -> dict:
    """List row. Masked contact only; no address line, identity, bank or credential data."""
    row = {"id": str(r.id), "member_login_id": r.member_login_id, "full_name": r.full_name,
           "mobile_masked": mask_mobile(r.mobile), "email_masked": mask_email(r.email), "status": r.status,
           "kyc_status": KYC_OF_STATUS.get(r.status), "onboarding": onboarding_progress(r), "city": r.city,
           "registered_at": r.created_at.isoformat() if r.created_at else None}
    if leader is not None:
        row["leader"] = leader_ref(leader)
    return row


def leader_ref(a: LeaderAccount) -> dict:
    return {"id": str(a.id), "login_id": a.login_id, "reference_id": a.reference_id,
            "full_name": a.user.full_name if a.user else None, "status": a.status}


def leaders_by_id(db: Session, ids: Iterable) -> Dict[uuid.UUID, LeaderAccount]:
    ids = list(set(ids))
    if not ids:
        return {}
    rows = db.execute(select(LeaderAccount).where(LeaderAccount.id.in_(ids))).unique().scalars().all()
    return {a.id: a for a in rows}


# ------------------------------------------------------------------ counts
def counts_by_leader(db: Session, leader_ids: Optional[Iterable] = None) -> Dict[uuid.UUID, Dict[str, int]]:
    """One grouped query for any number of Leaders (no per-Leader query)."""
    q = db.query(MemberRegistration.leader_account_id, MemberRegistration.status, func.count(MemberRegistration.id))
    if leader_ids is not None:
        q = q.filter(MemberRegistration.leader_account_id.in_(list(leader_ids)))
    out: Dict[uuid.UUID, Dict[str, int]] = {}
    for lid, st, n in q.group_by(MemberRegistration.leader_account_id, MemberRegistration.status).all():
        out.setdefault(lid, {})[st] = n
    return out


def count_block(by_status: Dict[str, int]) -> dict:
    cap = settings.MEMBER_MAX_PER_LEADER
    live = sum(by_status.get(s, 0) for s in CAPACITY_STATUSES)
    return {"assigned_customers": live, "capacity_limit": cap, "available_capacity": max(cap - live, 0),
            "by_status": {s: by_status.get(s, 0) for s in ALL_STATUSES}}


# ------------------------------------------------------------------ Leader scope
def leader_account_for(db: Session, user: User) -> LeaderAccount:
    acct = db.execute(select(LeaderAccount).where(LeaderAccount.user_id == user.id)).unique().scalars().first()
    if acct is None:
        raise ForbiddenException("No Leader account is linked to this user")
    if acct.status != "ACTIVE":
        raise ForbiddenException("Your Leader account is not active")
    return acct


def owned_query(db: Session, acct: LeaderAccount) -> Query:
    """THE Leader scoping rule. Every Leader read starts from this query."""
    return db.query(MemberRegistration).filter(MemberRegistration.leader_account_id == acct.id)


def get_owned_registration(db: Session, acct: LeaderAccount, reg_id: uuid.UUID) -> MemberRegistration:
    reg = owned_query(db, acct).filter(MemberRegistration.id == reg_id).first()
    if reg is None:      # same answer for "does not exist" and "belongs to someone else"
        raise NotFoundException("Customer not found")
    return reg


def leader_profile(db: Session, acct: LeaderAccount) -> dict:
    by = counts_by_leader(db, [acct.id]).get(acct.id, {})
    return {"login_id": acct.login_id, "reference_id": acct.reference_id, "full_name": acct.user.full_name,
            "email": acct.user.email, "mobile": acct.user.phone, "status": acct.status, "kyc_status": acct.kyc_status,
            "business_name": acct.business_name, "city": acct.city, "state": acct.state,
            "activated_at": acct.activated_at.isoformat() if acct.activated_at else None,
            "counts": count_block(by), "activity": activity_counts(db, owned_user_ids(db, acct.id))}


def owned_user_ids(db: Session, leader_id):
    return select(MemberRegistration.user_id).where(MemberRegistration.leader_account_id == leader_id,
                                                    MemberRegistration.user_id.is_not(None))


def activity_counts(db: Session, uid_select) -> dict:
    """Aggregate activity of a Leader's customers; a fixed number of COUNT queries regardless of portfolio size."""
    n = lambda q: q.scalar() or 0  # noqa: E731
    return {
        "bookings": n(db.query(func.count(PlotBooking.id)).filter(PlotBooking.buyer_user_id.in_(uid_select))),
        "site_visits": n(db.query(func.count(SiteVisit.id)).filter(SiteVisit.user_id.in_(uid_select))),
        "service_requests": n(db.query(func.count(SoilTestRequest.id)).filter(SoilTestRequest.user_id.in_(uid_select)))
        + n(db.query(func.count(EstateAddonProject.id)).filter(EstateAddonProject.buyer_user_id.in_(uid_select)))
        + n(db.query(func.count(ConstructionProject.id)).join(BuyerProfile, BuyerProfile.id == ConstructionProject.buyer_id)
            .filter(BuyerProfile.user_id.in_(uid_select))),
    }


# ------------------------------------------------------------------ customer detail (Leader / Admin)
def _contact_variants(reg: MemberRegistration) -> List[str]:
    d = reg.mobile[3:] if reg.mobile and reg.mobile.startswith("+91") else (reg.mobile or "")
    return [reg.mobile, d, "91" + d] if d else []


def _section(q: Query, order_col, mapper) -> dict:
    return {"total": q.order_by(None).count(), "items": [mapper(x) for x in q.order_by(order_col.desc()).limit(DETAIL_LIST_LIMIT).all()]}


def customer_detail(db: Session, reg: MemberRegistration, *, audience: str) -> dict:
    """Permitted detail only. ``audience`` is LEADER or ADMIN; ADMIN additionally sees booking amounts."""
    admin = audience == "ADMIN"
    leader = db.execute(select(LeaderAccount).where(LeaderAccount.id == reg.leader_account_id)).unique().scalars().first()
    out = customer_row(reg, leader if admin else None)
    out["state"] = reg.state
    out["decided_at"] = reg.decided_at.isoformat() if reg.decided_at else None
    out["buyer_kyc_status"] = None

    # Enquiries / visits are matched on contact details the customer has VERIFIED by OTP, never on guesses.
    enq_conds, visit_conds = [], []
    if reg.mobile_verified_at is not None:
        enq_conds.append(Enquiry.prospect_phone.in_(_contact_variants(reg)))
        visit_conds.append(SiteVisit.customer_phone.in_(_contact_variants(reg)))
    if reg.email_verified_at is not None:
        enq_conds.append(func.lower(Enquiry.prospect_email) == reg.email)
        visit_conds.append(func.lower(SiteVisit.customer_email) == reg.email)
    uid = reg.user_id
    if uid is not None:
        visit_conds.append(SiteVisit.user_id == uid)
        bp = db.query(BuyerProfile).filter(BuyerProfile.user_id == uid).first()
        out["buyer_kyc_status"] = bp.kyc_status if bp else None

    none = lambda: db.query(Enquiry).filter(False)  # noqa: E731
    enq_q = db.query(Enquiry).filter(or_(*enq_conds)) if enq_conds else none()
    out["enquiries"] = _section(enq_q, Enquiry.created_at, lambda e: {
        "id": str(e.id), "project": e.interested_project, "status": e.status,
        "created_at": e.created_at.isoformat() if e.created_at else None})
    visit_q = db.query(SiteVisit).filter(or_(*visit_conds)) if visit_conds else db.query(SiteVisit).filter(False)
    out["site_visits"] = _section(visit_q, SiteVisit.scheduled_datetime, lambda v: {
        "id": str(v.id), "project": v.project_name, "status": v.status,
        "scheduled_at": v.scheduled_datetime.isoformat() if v.scheduled_datetime else None})

    def booking(b: PlotBooking) -> dict:
        plot = b.plot
        d = {"id": str(b.id), "booking_number": b.booking_number, "status": b.booking_status,
             "booking_date": b.booking_date.isoformat() if b.booking_date else None,
             "plot_number": plot.plot_number if plot else None}
        if admin:
            d.update(agreed_total_price=str(b.agreed_total_price), total_paid_amount=str(b.total_paid_amount),
                     pending_balance=str(b.pending_balance))
        return d

    if uid is not None:
        out["bookings"] = _section(db.query(PlotBooking).filter(PlotBooking.buyer_user_id == uid), PlotBooking.booking_date, booking)
        soil = _section(db.query(SoilTestRequest).filter(SoilTestRequest.user_id == uid), SoilTestRequest.created_at, lambda s: {
            "id": str(s.id), "kind": "SOIL_TEST", "title": s.test_category, "status": s.status,
            "created_at": s.created_at.isoformat() if s.created_at else None})
        addon = _section(db.query(EstateAddonProject).filter(EstateAddonProject.buyer_user_id == uid), EstateAddonProject.created_at, lambda a: {
            "id": str(a.id), "kind": "ESTATE_ADDON", "title": a.addon_type, "status": a.milestone_status,
            "created_at": a.created_at.isoformat() if a.created_at else None})
        cons = _section(db.query(ConstructionProject).join(BuyerProfile, BuyerProfile.id == ConstructionProject.buyer_id)
                        .filter(BuyerProfile.user_id == uid), ConstructionProject.created_at, lambda c: {
            "id": str(c.id), "kind": "CONSTRUCTION", "title": c.project_code, "status": c.status,
            "created_at": c.created_at.isoformat() if c.created_at else None})
        out["service_requests"] = {"total": soil["total"] + addon["total"] + cons["total"],
                                   "items": sorted(soil["items"] + addon["items"] + cons["items"],
                                                   key=lambda x: x["created_at"] or "", reverse=True)[:DETAIL_LIST_LIMIT]}
    else:                                   # not yet an active member: no account, so no bookings/services exist
        out["bookings"] = {"total": 0, "items": []}
        out["service_requests"] = {"total": 0, "items": []}
    out["list_limit"] = DETAIL_LIST_LIMIT
    return out


# ------------------------------------------------------------------ Admin master view
def admin_summary(db: Session) -> dict:
    cap = settings.MEMBER_MAX_PER_LEADER
    leaders_by_status = dict(db.query(LeaderAccount.status, func.count(LeaderAccount.id)).group_by(LeaderAccount.status).all())
    cust = dict(db.query(MemberRegistration.status, func.count(MemberRegistration.id)).group_by(MemberRegistration.status).all())
    live_per_leader = (db.query(func.count(MemberRegistration.id)).filter(MemberRegistration.status.in_(CAPACITY_STATUSES))
                       .group_by(MemberRegistration.leader_account_id).all())
    return {"total_leaders": sum(leaders_by_status.values()), "leaders_by_status": leaders_by_status,
            "assigned_customers": sum(cust.get(s, 0) for s in CAPACITY_STATUSES),
            "customers_by_status": {s: cust.get(s, 0) for s in ALL_STATUSES},
            "leaders_at_capacity": sum(1 for (n,) in live_per_leader if n >= cap), "capacity_limit": cap}


def admin_leaders(db: Session, *, page: int, page_size: int, q: Optional[str], status: Optional[str]):
    lq = db.query(LeaderAccount).join(User, User.id == LeaderAccount.user_id)
    if status:
        lq = lq.filter(LeaderAccount.status == status)
    if q and q.strip():
        t = _like(q.strip())
        lq = lq.filter(or_(LeaderAccount.login_id.ilike(t, escape="\\"), LeaderAccount.reference_id.ilike(t, escape="\\"),
                           User.full_name.ilike(t, escape="\\")))
    total = lq.count()
    rows = lq.order_by(LeaderAccount.login_id).offset((page - 1) * page_size).limit(page_size).all()
    counts = counts_by_leader(db, [a.id for a in rows])
    return [{**leader_ref(a), "kyc_status": a.kyc_status, "business_name": a.business_name,
             "counts": count_block(counts.get(a.id, {}))} for a in rows], total


def admin_customers(db: Session, f: Filters, *, page: int, page_size: int):
    q = db.query(MemberRegistration)
    if f.leader_id:
        q = apply_filters(q.filter(MemberRegistration.leader_account_id == f.leader_id), f)
    else:
        q = apply_filters(q, f)
    rows, total = paginate(q.order_by(MemberRegistration.created_at.desc(), MemberRegistration.id), page, page_size)
    lm = leaders_by_id(db, [r.leader_account_id for r in rows])
    return [customer_row(r, lm.get(r.leader_account_id)) for r in rows], total


def leader_customers(db: Session, acct: LeaderAccount, f: Filters, *, page: int, page_size: int):
    q = apply_filters(owned_query(db, acct), f)          # f.leader_id is ignored on purpose
    rows, total = paginate(q.order_by(MemberRegistration.created_at.desc(), MemberRegistration.id), page, page_size)
    return [customer_row(r) for r in rows], total


def get_registration_admin(db: Session, reg_id) -> MemberRegistration:
    reg = db.get(MemberRegistration, reg_id)
    if reg is None:
        raise NotFoundException("Customer not found")
    return reg


# ------------------------------------------------------------------ reassignment
def _ledger_out(row: CustomerReassignment, lm: Dict, um: Dict) -> dict:
    fr, to, by = lm.get(row.from_leader_id), lm.get(row.to_leader_id), um.get(row.approved_by)
    return {"id": str(row.id), "registration_id": str(row.registration_id),
            "from_leader": leader_ref(fr) if fr else {"id": str(row.from_leader_id)},
            "to_leader": leader_ref(to) if to else {"id": str(row.to_leader_id)},
            "reason": row.reason, "approval_reference": row.approval_reference,
            "approved_by": {"id": str(row.approved_by), "login_id": by.login_id if by else None,
                            "full_name": by.full_name if by else None},
            "created_at": row.created_at.isoformat()}


def ledger_page(db: Session, *, registration_id=None, leader_id=None, page: int, page_size: int):
    q = db.query(CustomerReassignment)
    if registration_id:
        q = q.filter(CustomerReassignment.registration_id == registration_id)
    if leader_id:
        q = q.filter(or_(CustomerReassignment.from_leader_id == leader_id, CustomerReassignment.to_leader_id == leader_id))
    rows, total = paginate(q.order_by(CustomerReassignment.created_at.desc(), CustomerReassignment.id), page, page_size)
    lm = leaders_by_id(db, [x for r in rows for x in (r.from_leader_id, r.to_leader_id)])
    um = {u.id: u for u in db.query(User).filter(User.id.in_({r.approved_by for r in rows})).all()} if rows else {}
    return [_ledger_out(r, lm, um) for r in rows], total


def reassign_customer(db: Session, actor: User, reg_id, to_leader_id, reason: str, approval_reference: str,
                      ip: Optional[str]) -> dict:
    reason, ref = (reason or "").strip(), (approval_reference or "").strip()
    if len(reason) < 10:
        raise AppException("A reassignment reason of at least 10 characters is required.", 422, "REASON_REQUIRED")
    if len(ref) < 3:
        raise AppException("The Admin approval reference is required.", 422, "APPROVAL_REFERENCE_REQUIRED")
    reg = db.query(MemberRegistration).filter(MemberRegistration.id == reg_id).with_for_update().first()
    if reg is None:
        raise NotFoundException("Customer not found")
    if reg.status not in CAPACITY_STATUSES:
        raise AppException("Only live customer records (draft, pending or approved) can be reassigned.", 409, "BAD_STATE")
    if reg.leader_account_id == to_leader_id:
        raise AppException("The customer is already assigned to this Leader.", 409, "SAME_LEADER")
    target = db.execute(select(LeaderAccount).where(LeaderAccount.id == to_leader_id).with_for_update()).unique().scalars().first()
    if target is None:
        raise NotFoundException("Target Leader not found")
    if target.status != "ACTIVE":
        raise AppException("The target Leader is not active.", 409, "LEADER_NOT_ACTIVE")
    live = db.query(MemberRegistration).filter(MemberRegistration.leader_account_id == target.id,
                                               MemberRegistration.status.in_(CAPACITY_STATUSES)).count()
    if live >= settings.MEMBER_MAX_PER_LEADER:
        raise AppException("The target Leader already holds the maximum number of customers.", 409, "LEADER_CAPACITY_REACHED")
    source = db.execute(select(LeaderAccount).where(LeaderAccount.id == reg.leader_account_id)).unique().scalars().first()

    now = datetime.now(timezone.utc)
    entry = CustomerReassignment(id=uuid.uuid4(), registration_id=reg.id, from_leader_id=reg.leader_account_id,
                                 to_leader_id=target.id, reason=reason, approval_reference=ref,
                                 approved_by=actor.id, ip_address=ip, created_at=now)
    reg.leader_account_id = target.id
    reg.version += 1
    db.add(entry)
    log_audit_event(db, user_id=actor.id, action="CUSTOMER_REASSIGNED", entity_name=ENTITY, entity_id=reg.id,
                    old_values={"leader_account_id": str(source.id) if source else None,
                                "leader_reference_id": source.reference_id if source else None},
                    new_values={"leader_account_id": str(target.id), "leader_reference_id": target.reference_id,
                                "reason": reason, "approval_reference": ref, "ledger_id": str(entry.id)}, ip_address=ip)
    who = reg.member_login_id or f"application {str(reg.id)[:8]}"
    if source is not None:
        notify_user(db, source.user_id, "Customer reassigned", f"{who} is no longer in your portfolio.", "PORTFOLIO")
    notify_user(db, target.user_id, "Customer assigned", f"{who} has been added to your portfolio.", "PORTFOLIO")
    if reg.user_id:
        notify_user(db, reg.user_id, "Your assigned Leader changed", f"Your service Leader is now {target.user.full_name}.", "PORTFOLIO")
    db.commit()
    return {"customer": customer_row(reg, target), "ledger_id": str(entry.id)}


# ------------------------------------------------------------------ Member self-view (no client-supplied ids)
def member_registration_for(db: Session, user: User) -> Optional[MemberRegistration]:
    return db.query(MemberRegistration).filter(MemberRegistration.user_id == user.id).first()


def member_profile(db: Session, user: User) -> dict:
    reg = member_registration_for(db, user)
    bp = db.query(BuyerProfile).filter(BuyerProfile.user_id == user.id).first()
    leader = None
    if reg is not None:
        a = db.execute(select(LeaderAccount).where(LeaderAccount.id == reg.leader_account_id)).unique().scalars().first()
        if a is not None:       # Leader identity only: no e-mail, PAN, business or KYC data
            leader = {"full_name": a.user.full_name, "reference_id": a.reference_id,
                      "mobile_masked": mask_mobile(a.user.phone) if a.user.phone else None}
    return {"member_login_id": user.login_id, "full_name": user.full_name, "email": user.email, "mobile": user.phone,
            "status": reg.status if reg else "ACTIVE", "registered_at": reg.created_at.isoformat() if reg and reg.created_at else None,
            "city": reg.city if reg else None, "state": reg.state if reg else None,
            "kyc_status": bp.kyc_status if bp else None, "assigned_leader": leader}


def member_bookings(db: Session, user: User, page: int, page_size: int):
    q = db.query(PlotBooking).filter(PlotBooking.buyer_user_id == user.id).order_by(PlotBooking.booking_date.desc(), PlotBooking.id)
    rows, total = paginate(q, page, page_size)
    return [{"id": str(b.id), "booking_number": b.booking_number, "status": b.booking_status,
             "booking_date": b.booking_date.isoformat() if b.booking_date else None,
             "plot_number": b.plot.plot_number if b.plot else None, "agreed_total_price": str(b.agreed_total_price),
             "total_paid_amount": str(b.total_paid_amount), "pending_balance": str(b.pending_balance)} for b in rows], total


def member_transactions(db: Session, user: User, page: int, page_size: int):
    q = db.query(FinancialTransaction).filter(FinancialTransaction.user_id == user.id).order_by(FinancialTransaction.created_at.desc(), FinancialTransaction.id)
    rows, total = paginate(q, page, page_size)
    return [{"id": str(t.id), "reference_number": t.reference_number, "type": t.transaction_type, "amount": str(t.amount),
             "status": t.status, "receipt_number": t.receipt_number, "booking_id": str(t.booking_id),
             "created_at": t.created_at.isoformat() if t.created_at else None} for t in rows], total


def member_receipts(db: Session, user: User, page: int, page_size: int):
    q = (db.query(Payment).filter(Payment.user_id == user.id, Payment.status.in_(("VERIFIED", "REFUNDED")), Payment.receipt_number.isnot(None))
         .order_by(Payment.created_at.desc(), Payment.id))
    rows, total = paginate(q, page, page_size)
    return [{"id": str(p.id), "receipt_number": p.receipt_number, "amount": str(p.amount), "stage": p.payment_stage,
             "method": p.payment_method, "booking_id": str(p.booking_id),
             "payment_date": p.payment_date.isoformat() if p.payment_date else None} for p in rows], total


def member_documents(db: Session, user: User, page: int, page_size: int):
    """Metadata of the member's OWN documents only (own buyer profile or own bookings). No file location is returned."""
    own_buyer = select(BuyerProfile.id).where(BuyerProfile.user_id == user.id)
    own_booking = select(PlotBooking.id).where(PlotBooking.buyer_user_id == user.id)
    q = (db.query(DocumentRecord).filter(or_(DocumentRecord.buyer_id.in_(own_buyer), DocumentRecord.booking_id.in_(own_booking)))
         .order_by(DocumentRecord.created_at.desc(), DocumentRecord.id))
    rows, total = paginate(q, page, page_size)
    return [{"id": str(d.id), "title": d.title, "document_type": d.document_type, "verification_status": d.verification_status,
             "document_date": d.document_date.isoformat() if d.document_date else None,
             "created_at": d.created_at.isoformat() if d.created_at else None} for d in rows], total


def member_service_requests(db: Session, user: User) -> dict:
    cap = 50
    soil = db.query(SoilTestRequest).filter(SoilTestRequest.user_id == user.id)
    addon = db.query(EstateAddonProject).filter(EstateAddonProject.buyer_user_id == user.id)
    cons = db.query(ConstructionProject).join(BuyerProfile, BuyerProfile.id == ConstructionProject.buyer_id).filter(BuyerProfile.user_id == user.id)
    iso = lambda d: d.isoformat() if d else None  # noqa: E731
    return {"limit": cap,
            "soil_tests": {"total": soil.count(), "items": [{"id": str(s.id), "category": s.test_category, "status": s.status, "created_at": iso(s.created_at)}
                                                           for s in soil.order_by(SoilTestRequest.created_at.desc()).limit(cap)]},
            "estate_addons": {"total": addon.count(), "items": [{"id": str(a.id), "type": a.addon_type, "status": a.milestone_status, "created_at": iso(a.created_at)}
                                                               for a in addon.order_by(EstateAddonProject.created_at.desc()).limit(cap)]},
            "construction": {"total": cons.count(), "items": [{"id": str(c.id), "project_code": c.project_code, "status": c.status, "created_at": iso(c.created_at)}
                                                              for c in cons.order_by(ConstructionProject.created_at.desc()).limit(cap)]}}
