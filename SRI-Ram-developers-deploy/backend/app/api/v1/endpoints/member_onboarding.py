"""Phase 19 - Member onboarding API.

  /api/v1/member-registration/*      PUBLIC. Invitation token opens a draft; the per-applicant registration
                                     token (header X-Registration-Token) drives it. No login required.
  /api/v1/leader/members/*           LEADER only; scoped to the caller's own LeaderAccount.
  /api/v1/admin/member-registrations ADMIN / SUPER_ADMIN; approve / reject; SUPER_ADMIN-only audited reveal.
"""
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Query, Request, Response
from sqlalchemy.orm import Session

from backend.app.api.deps import require_roles
from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.roles import ADMIN_ROLES, LEADER, MEMBER, SUPER_ADMIN
from backend.app.models.auth import User
from backend.app.models.leader_account import LeaderAccount
from backend.app.schemas.base import APIResponse
from backend.app.schemas.member_onboarding import (
    ApproveBody, ConsentSubmit, InvitationToken, LeaderReference, OtpSend, OtpVerify, PasswordSet, RegistrationStart, RejectBody,
)
from backend.app.services import member_downline_service as downline_svc
from backend.app.services import member_onboarding_service as svc
from backend.app.services import otp_providers, otp_service

public = APIRouter()
leader = APIRouter()
admin = APIRouter()
member = APIRouter()


def _ip(request: Request) -> Optional[str]:
    return request.client.host if request.client else None


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


# ------------------------------------------------------------------ public
@public.get("/provider-status")
def provider_status():
    """Truthful verification-mode report (never claims delivery was tested)."""
    s = otp_providers.provider_status()
    return APIResponse(success=True, message="Verification provider status", data=s)


@public.post("/invitation/inspect")
def inspect_invitation(body: InvitationToken, request: Request, response: Response, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Invitation is valid", data=svc.inspect_invitation(db, body.token, _ip(request)))


@public.post("/invitation/by-reference")
def invitation_by_reference(body: LeaderReference, request: Request, response: Response, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Leader reference verified",
                       data=svc.invitation_for_reference(db, body.reference_id, _ip(request)))


@public.post("/start")
def start(body: RegistrationStart, request: Request, response: Response, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Registration started", data=svc.start_registration(db, body, _ip(request)))


def _reg(db: Session, reg_id: UUID, token: Optional[str], request: Request, lock: bool = False):
    return svc.resolve_registration(db, reg_id, token or "", _ip(request), lock=lock)


@public.get("/{reg_id}/status")
def status(reg_id: UUID, request: Request, response: Response, x_registration_token: Optional[str] = Header(None),
           db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Registration status", data=svc.status_out(_reg(db, reg_id, x_registration_token, request)))


@public.post("/{reg_id}/otp/send")
def otp_send(reg_id: UUID, body: OtpSend, request: Request, response: Response,
             x_registration_token: Optional[str] = Header(None), db: Session = Depends(get_db)):
    _no_store(response)
    reg = _reg(db, reg_id, x_registration_token, request, lock=True)
    return APIResponse(success=True, message="Verification code sent", data=otp_service.issue_otp(db, reg, body.channel, ip=_ip(request)))


@public.post("/{reg_id}/otp/verify")
def otp_verify(reg_id: UUID, body: OtpVerify, request: Request, response: Response,
               x_registration_token: Optional[str] = Header(None), db: Session = Depends(get_db)):
    _no_store(response)
    reg = _reg(db, reg_id, x_registration_token, request, lock=True)
    otp_service.verify_otp(db, reg, body.channel, body.code)
    return APIResponse(success=True, message="Verified", data=svc.status_out(reg))


@public.post("/{reg_id}/password")
def password(reg_id: UUID, body: PasswordSet, request: Request, response: Response,
             x_registration_token: Optional[str] = Header(None), db: Session = Depends(get_db)):
    _no_store(response)
    reg = _reg(db, reg_id, x_registration_token, request, lock=True)
    svc.set_password(db, reg, body.password, body.confirm_password)
    return APIResponse(success=True, message="Password saved", data=svc.status_out(reg))


@public.post("/{reg_id}/submit")
def submit(reg_id: UUID, body: ConsentSubmit, request: Request, response: Response,
           x_registration_token: Optional[str] = Header(None), db: Session = Depends(get_db)):
    _no_store(response)
    reg = _reg(db, reg_id, x_registration_token, request, lock=True)
    svc.submit(db, reg, accept_privacy=body.accept_privacy_notice, accept_terms=body.accept_terms,
               privacy_version=body.privacy_notice_version, terms_version=body.terms_version, ip=_ip(request))
    return APIResponse(success=True, message="Submitted for Admin/KYC approval", data=svc.status_out(reg))


# ------------------------------------------------------------------ Leader (own records only)
Lead = Depends(require_roles([LEADER]))


@leader.get("/dashboard")
def dashboard(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    acct = svc.leader_account_for(db, user)
    data = {"login_id": acct.login_id, "reference_id": acct.reference_id, "status": acct.status,
            **svc.leader_stats(db, acct)}
    if acct.status == "ACTIVE":
        data.update(svc.get_or_create_invitation(db, acct, actor_id=user.id))
    return APIResponse(success=True, message="Leader onboarding dashboard", data=data)


@leader.post("/invitation/rotate")
def rotate(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    """Revokes the current link immediately and issues a new one (e.g. after a link was shared by mistake)."""
    _no_store(response)
    acct = svc.leader_account_for(db, user)
    return APIResponse(success=True, message="New invitation link issued; the old link no longer works",
                       data=svc.get_or_create_invitation(db, acct, rotate=True, actor_id=user.id))


@leader.get("")
def my_members(response: Response, page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
               status: Optional[str] = Query(None, pattern="^(DRAFT|PENDING_APPROVAL|APPROVED|REJECTED|WITHDRAWN)$"),
               user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    acct = svc.leader_account_for(db, user)
    items, total = svc.leader_members(db, acct, page=page, page_size=page_size, status=status)
    return APIResponse(success=True, message="Your assigned customers", data=items,
                       meta={"page": page, "page_size": page_size, "total": total})


@leader.get("/tree")
def leader_member_tree(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    acct = svc.leader_account_for(db, user)
    return APIResponse(success=True, message="Your approved Member placement tree", data=svc.leader_tree(db, acct))


# ------------------------------------------------------------------ Admin
Adm = Depends(require_roles(ADMIN_ROLES))
Super = Depends(require_roles([SUPER_ADMIN]))


@admin.get("")
def admin_list(response: Response, page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
               status: Optional[str] = Query("PENDING_APPROVAL", pattern="^(DRAFT|PENDING_APPROVAL|APPROVED|REJECTED|WITHDRAWN)$"),
               user: User = Adm, db: Session = Depends(get_db)):
    _no_store(response)
    items, total = svc.admin_list(db, status=status, page=page, page_size=page_size)
    return APIResponse(success=True, message="Member registrations", data=items,
                       meta={"page": page, "page_size": page_size, "total": total})


@admin.post("/{reg_id}/approve")
def approve(reg_id: UUID, body: ApproveBody, request: Request, response: Response, user: User = Adm, db: Session = Depends(get_db)):
    _no_store(response)
    reg = svc.approve(db, user, reg_id, body.note, _ip(request))
    return APIResponse(success=True, message="Approved. Member account activated.", data=svc.admin_view(db, reg))


@admin.post("/{reg_id}/reject")
def reject(reg_id: UUID, body: RejectBody, request: Request, response: Response, user: User = Adm, db: Session = Depends(get_db)):
    _no_store(response)
    reg = svc.reject(db, user, reg_id, body.reason, _ip(request))
    return APIResponse(success=True, message="Rejected", data=svc.admin_view(db, reg))


@admin.post("/{reg_id}/reveal-sensitive")
def reveal(reg_id: UUID, request: Request, response: Response, user: User = Super, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Sensitive data revealed and audited", data=svc.reveal_sensitive(db, user, reg_id, _ip(request)))


@admin.get("/tree")
def admin_member_tree(leader_id: UUID, response: Response, user: User = Adm, db: Session = Depends(get_db)):
    _no_store(response)
    acct = db.get(LeaderAccount, leader_id)
    if acct is None:
        from backend.app.core.exceptions import NotFoundException
        raise NotFoundException("Leader not found")
    return APIResponse(success=True, message="Leader Member placement tree", data=svc.leader_tree(db, acct))


Member = Depends(require_roles([MEMBER]))


@member.get("/tree")
def member_tree(response: Response, user: User = Member, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Your Leader, your profile, and your direct children",
                       data=svc.member_tree(db, user))


@member.get("/downline")
def member_downline(response: Response, user: User = Member, db: Session = Depends(get_db)):
    """Phase 27 part 3: the caller's OWN downline tree with a payment status (PAYING / OVERDUE / NOT_STARTED) per member.
    No id is accepted; no amounts, contact data or other branches are returned."""
    _no_store(response)
    return APIResponse(success=True, message="Your downline and who is paying", data=downline_svc.downline(db, user))
