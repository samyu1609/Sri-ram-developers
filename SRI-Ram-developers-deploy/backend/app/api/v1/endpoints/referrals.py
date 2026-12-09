"""Single-Level RERA Registered Channel Partner / Real Estate Agent Brokerage Module.

Replaces multi-level 1:2 binary trees with compliant direct plot-sale brokerage (flat 2%-5%)
payable only after a direct plot booking and payment receipt are verified.
"""
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from backend.app.api.deps import get_current_active_user, get_user_roles, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException, ConflictException, ForbiddenException, NotFoundException
from backend.app.core.roles import ADMIN_ROLES, BACKOFFICE_ROLES, FINANCE_ROLES, LEADER, RERA_AGENT
from backend.app.models.auth import Role, User, UserProfile
from backend.app.models.channel_partner import BrokerageRecord, ChannelPartner
from backend.app.models.leader_account import LeaderAccount
from backend.app.services import brokerage_rules
from backend.app.services import meeting_service
from backend.app.models.document_record import DocumentRecord
from backend.app.models.financial import Payment
from backend.app.models.land_allocation import PlotBooking
from backend.app.schemas.base import APIResponse
from backend.app.schemas.enterprise import (
    BrokerageCalculateRequest,
    BrokeragePayoutUpdate,
    BrokerageRecordResponse,
    ChannelPartnerCreate,
    ChannelPartnerResponse,
    ChannelPartnerVerifyRequest,
    LeaderInviteCreate,
    LeaderApplicationDocumentCreate,
)
from backend.app.services.id_sequence_service import next_leader_id
from backend.app.services.reference_id_service import new_referral_reference_id
from backend.app.services.audit_service import log_audit_event
from backend.app.services.booking_service import generate_code
from backend.app.services.registration_workflow_service import issue_activation_token, notify_admins, notify_user, record_approval
from backend.app.core.security import get_password_hash
from backend.app.models.registration import RegistrationApprovalHistory
from backend.app.models.system import Notification
import secrets

router = APIRouter()

TWO_DP = Decimal("0.01")


def _q2(val: Decimal) -> Decimal:
    return val.quantize(TWO_DP, rounding=ROUND_HALF_UP)


@router.post("/partners/register", response_model=APIResponse[ChannelPartnerResponse], status_code=status.HTTP_201_CREATED)
def register_channel_partner(
    req: ChannelPartnerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Register a TNRERA Licensed Real Estate Agent / Channel Partner (single-level only)."""
    roles = get_user_roles(current_user)
    if roles.intersection(ADMIN_ROLES) and req.user_id is None:
        raise AppException("Use the Admin Leader invite workflow to create a Leader account", status_code=400, error_code="LEADER_INVITE_REQUIRED")
    target_user_id = req.user_id if (req.user_id and roles.intersection(ADMIN_ROLES)) else current_user.id

    target_user = db.query(User).filter(User.id == target_user_id).first()
    if not target_user:
        raise NotFoundException("Target user not found")

    if db.query(ChannelPartner).filter(ChannelPartner.user_id == target_user_id).first():
        raise ConflictException("Channel Partner profile already exists for this user")

    if (
        db.query(ChannelPartner)
        .filter(ChannelPartner.rera_registration_number == req.rera_registration_number.strip())
        .first()
    ):
        raise ConflictException("RERA registration number is already registered with another partner")

    partner = ChannelPartner(
        user_id=target_user_id,
        partner_code=None,
        referral_reference_id=None,
        rera_registration_number=req.rera_registration_number.strip(),
        rera_valid_until=req.rera_valid_until,
        agency_name=req.agency_name,
        pan_number=req.pan_number,
        gst_number=req.gst_number,
        bank_name=req.bank_name,
        bank_account_number=req.bank_account_number,
        bank_ifsc=req.bank_ifsc,
        default_brokerage_rate=req.default_brokerage_rate,
        verification_status="PENDING",
        is_active=False,
    )
    target_user.is_active = False
    target_user.is_verified = False
    target_user.hashed_password = get_password_hash(secrets.token_urlsafe(48))
    db.add(partner)
    db.flush()
    record_approval(db, subject_type="LEADER", subject_id=partner.id, stage="APPLICATION", decision="SUBMITTED", actor_user_id=current_user.id)
    notify_admins(db, "Leader application awaiting documents", f"Leader application {partner.id} needs required documents and Admin review.",
                  dedupe_key=f"leader_application:{partner.id}:SUBMITTED")
    notify_user(db, target_user.id, "Leader application pending", "Your Leader application was received. Account access will be enabled after document review and activation.",
                dedupe_key=f"leader_application:{partner.id}:RECEIVED")

    log_audit_event(
        db,
        user_id=current_user.id,
        action="CREATE",
        entity_name="channel_partners",
        entity_id=partner.id,
        new_values={
            "partner_code": None,
            "referral_reference_id": partner.referral_reference_id,
            "rera_registration_number": partner.rera_registration_number,
            "default_brokerage_rate": partner.default_brokerage_rate,
        },
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException("RERA registration is already in use") from exc
    db.refresh(partner)
    return APIResponse(
        success=True,
        message="Leader application registered and pending document review.",
        data=ChannelPartnerResponse.model_validate(partner),
    )


@router.post("/partners/invite", response_model=APIResponse[ChannelPartnerResponse], status_code=status.HTTP_201_CREATED)
def invite_leader(body: LeaderInviteCreate, db: Session = Depends(get_db), current_user: User = Depends(require_roles(ADMIN_ROLES))):
    email = str(body.email).lower().strip()
    if db.query(User.id).filter(or_(User.email == email, User.phone == body.phone)).first():
        raise ConflictException("A user with this email or mobile number already exists")
    if db.query(ChannelPartner.id).filter(ChannelPartner.rera_registration_number == body.rera_registration_number.strip()).first():
        raise ConflictException("RERA registration number is already registered")
    customer_role = db.query(Role).filter(Role.name == "CUSTOMER").first()
    if not customer_role:
        raise AppException("System roles are not seeded", status_code=500, error_code="ROLES_NOT_SEEDED")
    user = User(email=email, phone=body.phone, full_name=body.full_name.strip(),
                hashed_password=get_password_hash(secrets.token_urlsafe(48)), is_active=False,
                is_verified=False, roles=[customer_role])
    db.add(user)
    db.flush()
    db.add(UserProfile(user_id=user.id))
    partner = ChannelPartner(
        user_id=user.id, partner_code=None, referral_reference_id=None,
        rera_registration_number=body.rera_registration_number.strip(), rera_valid_until=body.rera_valid_until,
        agency_name=body.agency_name, pan_number=body.pan_number,
        default_brokerage_rate=body.default_brokerage_rate, verification_status="PENDING", is_active=False,
    )
    db.add(partner)
    db.flush()
    record_approval(db, subject_type="LEADER", subject_id=partner.id, stage="INVITATION", decision="CREATED", actor_user_id=current_user.id)
    notify_user(db, user.id, "Leader invitation created", "An Admin created your Leader application. Required documents must be submitted and approved before account activation.",
                dedupe_key=f"leader_application:{partner.id}:INVITED")
    log_audit_event(db, user_id=current_user.id, action="LEADER_INVITED", entity_name="channel_partners", entity_id=partner.id,
                    new_values={"email": email, "rera_registration_number": partner.rera_registration_number})
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException("Leader email, mobile, or RERA registration is already in use") from exc
    db.refresh(partner)
    return APIResponse(success=True, message="Leader invitation created; awaiting document verification", data=ChannelPartnerResponse.model_validate(partner))


@router.post("/partners/{partner_id}/application-documents", status_code=status.HTTP_201_CREATED)
def add_leader_application_document(
    partner_id: UUID, body: LeaderApplicationDocumentCreate, db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    partner = db.query(ChannelPartner).filter(ChannelPartner.id == partner_id).with_for_update().first()
    if not partner:
        raise NotFoundException("Leader application not found")
    if partner.verification_status != "PENDING":
        raise ConflictException("Documents can be added only while the Leader application is pending")
    doc = DocumentRecord(
        title=body.title, document_type=body.document_type, channel_partner_id=partner.id,
        uploaded_by=current_user.id, approval_number=body.approval_number,
        issuing_authority=body.issuing_authority, document_date=body.document_date,
        file_url=body.file_url, file_size_bytes=0, is_public=False,
        verification_status="PENDING", is_verified=False,
    )
    db.add(doc)
    db.flush()
    record_approval(db, subject_type="LEADER", subject_id=partner.id, stage="DOCUMENT_COLLECTION", decision=f"{body.document_type}_SUBMITTED", actor_user_id=current_user.id)
    log_audit_event(db, user_id=current_user.id, action="LEADER_DOCUMENT_SUBMITTED", entity_name="document_records", entity_id=doc.id,
                    new_values={"partner_id": str(partner.id), "document_type": doc.document_type})
    db.commit()
    return APIResponse(success=True, message="Leader application document submitted for verification", data={"id": str(doc.id), "document_type": doc.document_type, "verification_status": doc.verification_status})


@router.get("/partners", response_model=APIResponse[List[ChannelPartnerResponse]])
def list_channel_partners(
    verification_status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """List RERA Channel Partners (Backoffice sees all; others see only their own)."""
    roles = get_user_roles(current_user)
    query = db.query(ChannelPartner)
    if not roles.intersection(BACKOFFICE_ROLES):
        query = query.filter(ChannelPartner.user_id == current_user.id)
    if verification_status:
        query = query.filter(ChannelPartner.verification_status == verification_status)
    rows = query.order_by(ChannelPartner.created_at.desc()).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} channel partners",
        data=[ChannelPartnerResponse.model_validate(r) for r in rows],
    )


@router.get("/partners/me")
def get_my_channel_partner_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Authenticated RERA Agent dashboard: own RERA status, direct attributed bookings & brokerage ledger."""
    partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id).first()
    if not partner:
        raise NotFoundException("Channel partner profile not found for current user")
    if not partner.is_active or partner.verification_status != "VERIFIED":
        raise ForbiddenException("Channel partner account is not active and verified")

    direct_bookings = (
        db.query(PlotBooking)
        .filter(PlotBooking.channel_partner_id == partner.id)
        .order_by(PlotBooking.created_at.desc())
        .all()
    )
    brokerages = (
        db.query(BrokerageRecord)
        .filter(BrokerageRecord.channel_partner_id == partner.id)
        .order_by(BrokerageRecord.created_at.desc())
        .all()
    )
    return APIResponse(
        success=True,
        message="RERA Channel Partner summary loaded",
        data={
            "partner": ChannelPartnerResponse.model_validate(partner),
            "direct_bookings_count": len(direct_bookings),
            "direct_bookings": [
                {
                    "booking_id": str(b.id),
                    "booking_number": b.booking_number,
                    "booking_status": b.booking_status,
                    "agreed_total_price": str(b.agreed_total_price),
                    "total_paid_amount": str(b.total_paid_amount),
                }
                for b in direct_bookings
            ],
            "brokerage_ledger": [BrokerageRecordResponse.model_validate(r) for r in brokerages],
        },
    )


@router.patch("/partners/{partner_id}/verify")
def verify_channel_partner(
    partner_id: UUID,
    body: ChannelPartnerVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Admin: verify/reject/suspend a Leader; activation remains pending until password setup."""
    partner = db.query(ChannelPartner).filter(ChannelPartner.id == partner_id).with_for_update().first()
    if not partner:
        raise NotFoundException("Channel partner not found")

    partner_user = db.query(User).filter(User.id == partner.user_id).first()
    old_status = partner.verification_status
    old_role_names = sorted(role.name for role in (partner_user.roles if partner_user else []))
    activation_token = None
    activation_expires_at = None
    if body.default_brokerage_rate is not None:
        partner.default_brokerage_rate = body.default_brokerage_rate

    if body.verification_status == "VERIFIED":
        if old_status not in {"PENDING", "SUSPENDED"}:
            raise ConflictException("Only a pending or suspended Leader application can be approved")
        required_types = {"RERA_LICENSE", "IDENTITY_PROOF", "ADDRESS_PROOF"}
        verified_docs = {row[0] for row in db.query(DocumentRecord.document_type).filter(
            DocumentRecord.channel_partner_id == partner.id,
            DocumentRecord.document_type.in_(required_types),
            DocumentRecord.is_verified.is_(True),
        ).all()}
        if not required_types.issubset(verified_docs):
            raise ConflictException("RERA, identity and address documents must all be verified before approval")
        partner.partner_code = partner.partner_code or next_leader_id(db)
        partner.referral_reference_id = partner.referral_reference_id or new_referral_reference_id("leader")
        partner.verification_status = "VERIFIED"
        partner.rejection_reason = None
        # Admin verification completes review; the profile remains inactive until
        # the one-time password activation succeeds.
        partner.is_active = False
        partner.verified_by = current_user.id
        partner.verified_at = datetime.now(timezone.utc)
        if partner_user:
            partner_user.is_active = False
            partner_user.is_verified = False
            partner_user.roles = [r for r in partner_user.roles if r.name not in {"MEMBER", "CUSTOMER", LEADER, RERA_AGENT}]
            agent_role = db.query(Role).filter(Role.name == RERA_AGENT).first()
            leader_role = db.query(Role).filter(Role.name == LEADER).first()
            if agent_role:
                partner_user.roles.append(agent_role)
            if leader_role:
                partner_user.roles.append(leader_role)
            activation_token, activation_expires_at = issue_activation_token(db, partner_user.id, "LEADER")
            notify_user(db, partner_user.id, "Leader application approved", "Your documents are approved. Use the secure activation link to set your password.",
                        dedupe_key=f"leader_application:{partner.id}:APPROVED")
        record_approval(db, subject_type="LEADER", subject_id=partner.id, stage="ADMIN_VERIFICATION", decision="APPROVED", actor_user_id=current_user.id)
    elif body.verification_status == "REJECTED":
        if old_status != "PENDING":
            raise ConflictException("Only a pending Leader application can be rejected")
        partner.verification_status = "REJECTED"
        partner.rejection_reason = body.rejection_reason
        partner.is_active = False
        partner.verified_by = current_user.id
        partner.verified_at = datetime.now(timezone.utc)
        if partner_user:
            partner_user.is_active = False
            partner_user.is_verified = False
        record_approval(db, subject_type="LEADER", subject_id=partner.id, stage="ADMIN_VERIFICATION", decision="REJECTED",
                        actor_user_id=current_user.id, reason=body.rejection_reason)
        if partner_user:
            notify_user(db, partner_user.id, "Leader application rejected", body.rejection_reason or "Please contact the company.",
                        dedupe_key=f"leader_application:{partner.id}:REJECTED")
    elif body.verification_status == "SUSPENDED":
        if old_status != "VERIFIED":
            raise ConflictException("Only an approved Leader can be suspended")
        partner.verification_status = "SUSPENDED"
        partner.rejection_reason = body.rejection_reason
        partner.is_active = False
        if partner_user:
            partner_user.is_active = False
            partner_user.is_verified = False
            partner_user.roles = [r for r in partner_user.roles if r.name not in {LEADER, RERA_AGENT}]
        record_approval(db, subject_type="LEADER", subject_id=partner.id, stage="ACCOUNT_STATUS", decision="SUSPENDED", actor_user_id=current_user.id, reason=body.rejection_reason)

    log_audit_event(
        db,
        user_id=current_user.id,
        action="PARTNER_VERIFY",
        entity_name="channel_partners",
        entity_id=partner.id,
        old_values={"verification_status": old_status, "user_roles": old_role_names},
        new_values={
            "verification_status": partner.verification_status,
            "partner_code": partner.partner_code,
            "referral_reference_id": partner.referral_reference_id,
            "is_active": partner.is_active,
            "rejection_reason": partner.rejection_reason,
            "default_brokerage_rate": partner.default_brokerage_rate,
            "user_roles": sorted(role.name for role in (partner_user.roles if partner_user else [])),
        },
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException("Leader identifiers or approval state conflict with existing records") from exc
    db.refresh(partner)
    data = ChannelPartnerResponse.model_validate(partner).model_dump(mode="json")
    if activation_token:
        data.update({"activation_path": "/auth/activate?token=" + activation_token,
                     "activation_token": activation_token,
                     "activation_expires_at": activation_expires_at.isoformat() if activation_expires_at else None})
    return APIResponse(success=True, message=f"Leader application status set to {partner.verification_status}", data=data)


@router.post("/partners/{partner_id}/activation-link")
def resend_leader_activation_link(partner_id: UUID, db: Session = Depends(get_db), current_user: User = Depends(require_roles(ADMIN_ROLES))):
    partner = db.query(ChannelPartner).filter(ChannelPartner.id == partner_id).with_for_update().first()
    if not partner or partner.verification_status != "VERIFIED":
        raise NotFoundException("Approved Leader application not found")
    user = db.query(User).filter(User.id == partner.user_id).with_for_update().first()
    if not user or user.is_active:
        raise ConflictException("Activation link is available only to an approved, inactive Leader")
    raw, expires = issue_activation_token(db, user.id, "LEADER")
    notify_user(db, user.id, "New Leader activation link", "A new secure activation link was generated. Any earlier link is no longer valid.")
    record_approval(db, subject_type="LEADER", subject_id=partner.id, stage="ACTIVATION_LINK", decision="RESENT", actor_user_id=current_user.id)
    log_audit_event(db, user_id=current_user.id, action="ACTIVATION_LINK_ISSUED", entity_name="channel_partners", entity_id=partner.id,
                    new_values={"expires_at": expires.isoformat()})
    db.commit()
    return APIResponse(success=True, message="Leader activation link generated", data={
        "activation_path": "/auth/activate?token=" + raw, "activation_token": raw, "expires_at": expires.isoformat(),
    })


@router.get("/partners/{partner_id}/approval-history")
def leader_approval_history(partner_id: UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    partner = db.query(ChannelPartner).filter(ChannelPartner.id == partner_id).first()
    if not partner:
        raise NotFoundException("Leader application not found")
    roles = get_user_roles(current_user)
    if current_user.id != partner.user_id and not roles.intersection(ADMIN_ROLES):
        raise ForbiddenException("Cannot view this Leader application's history")
    rows = db.query(RegistrationApprovalHistory).filter(RegistrationApprovalHistory.subject_type == "LEADER",
        RegistrationApprovalHistory.subject_id == str(partner.id)).order_by(RegistrationApprovalHistory.created_at.asc()).all()
    return APIResponse(success=True, data=[{"stage": r.stage, "decision": r.decision, "reason": r.reason,
        "actor_user_id": str(r.actor_user_id) if r.actor_user_id else None, "created_at": r.created_at.isoformat()} for r in rows])


@router.post("/brokerage/calculate", response_model=APIResponse[BrokerageRecordResponse], status_code=status.HTTP_201_CREATED)
def calculate_single_level_brokerage(
    req: BrokerageCalculateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(FINANCE_ROLES)),
):
    """Accounts/Admin: Calculate flat 2%-5% single-level brokerage ONLY after booking & payment verification."""
    booking = db.query(PlotBooking).filter(PlotBooking.id == req.booking_id).with_for_update().first()
    if not booking:
        raise NotFoundException("Plot booking not found")

    if not booking.channel_partner_id:
        raise AppException(
            "No RERA Channel Partner is attributed to this direct plot booking",
            status_code=400,
            error_code="NO_CHANNEL_PARTNER",
        )

    partner = db.query(ChannelPartner).filter(ChannelPartner.id == booking.channel_partner_id).first()
    if not partner or not partner.is_active or partner.verification_status != "VERIFIED":
        raise AppException(
            "Attributed Channel Partner is not RERA-verified and active",
            status_code=400,
            error_code="PARTNER_NOT_VERIFIED",
        )

    if partner.user_id == booking.buyer_user_id:
        raise AppException("Self-brokerage on own plot purchase is forbidden", status_code=400)

    if booking.booking_status not in ("BOOKED", "AGREEMENT_SIGNED", "REGISTERED"):
        raise AppException(
            f"Brokerage cannot be calculated while booking is in state {booking.booking_status}",
            status_code=400,
            error_code="BOOKING_NOT_VERIFIED",
        )

    verified_payment = (
        db.query(Payment)
        .filter(Payment.booking_id == booking.id, Payment.status == "VERIFIED")
        .order_by(Payment.verified_at.desc())
        .first()
    )
    if not verified_payment or booking.total_paid_amount <= Decimal("0.00"):
        raise AppException(
            "At least one VERIFIED buyer payment receipt is required before calculating RERA brokerage",
            status_code=400,
            error_code="PAYMENT_NOT_VERIFIED",
        )

    elig = brokerage_rules.eligibility(booking)
    if not elig["eligible"]:
        raise AppException(
            f"Brokerage can be calculated only after the buyer has paid at least {elig['required_percent']}% of the "
            f"agreed price (verified). Paid so far: {elig['paid_percent']}% - short by INR {elig['shortfall']}.",
            status_code=400, error_code="BROKERAGE_NOT_ELIGIBLE", details=elig,
        )

    existing = db.query(BrokerageRecord).filter(BrokerageRecord.booking_id == booking.id).first()
    if existing:
        raise ConflictException("Single-level brokerage has already been recorded for this booking")

    rate = req.brokerage_rate_percent if req.brokerage_rate_percent is not None else partner.default_brokerage_rate
    rate = _q2(Decimal(rate))
    if rate < Decimal("2.00") or rate > Decimal("5.00"):
        raise AppException("Brokerage rate must be strictly between 2.00% and 5.00%", status_code=400)

    sale_value = _q2(Decimal(booking.agreed_total_price))
    gross = _q2(sale_value * rate / Decimal("100"))
    tds_rate = _q2(Decimal(req.tds_rate_percent))
    tds_amt = _q2(gross * tds_rate / Decimal("100"))
    net_payable = gross - tds_amt

    record = BrokerageRecord(
        channel_partner_id=partner.id,
        booking_id=booking.id,
        verified_payment_id=verified_payment.id,
        sale_value=sale_value,
        brokerage_rate_percent=rate,
        gross_brokerage=gross,
        tds_rate_percent=tds_rate,
        tds_amount=tds_amt,
        net_payable=net_payable,
        status="CALCULATED",
        notes=req.notes or f"Single-level {rate}% brokerage on verified booking {booking.booking_number}",
    )
    try:
        db.add(record)
        db.flush()
        log_audit_event(
            db,
            user_id=current_user.id,
            action="BROKERAGE_CALCULATE",
            entity_name="brokerage_ledger",
            entity_id=record.id,
            new_values={
                "booking_id": str(booking.id),
                "channel_partner_id": str(partner.id),
                "rate_percent": rate,
                "gross_brokerage": gross,
                "tds_amount": tds_amt,
                "net_payable": net_payable,
            },
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException("Duplicate single-level brokerage blocked") from exc

    db.refresh(record)
    return APIResponse(
        success=True,
        message=f"Flat {rate}% RERA brokerage calculated (Net payable: ₹{net_payable})",
        data=BrokerageRecordResponse.model_validate(record),
    )


@router.get("/brokerage-eligibility/{booking_id}")
def brokerage_eligibility(
    booking_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(FINANCE_ROLES)),
):
    """Accounts/Admin: has the buyer paid enough (verified) for brokerage to be calculated?"""
    booking = db.query(PlotBooking).filter(PlotBooking.id == booking_id).first()
    if not booking:
        raise NotFoundException("Plot booking not found")
    return APIResponse(success=True, message="Brokerage eligibility", data={
        "booking_id": str(booking.id), "has_channel_partner": bool(booking.channel_partner_id),
        **brokerage_rules.eligibility(booking)})


@router.get("/brokerage", response_model=APIResponse[List[BrokerageRecordResponse]])
def list_brokerage_ledger(
    booking_id: Optional[UUID] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([*FINANCE_ROLES, RERA_AGENT])),
):
    """Accounts/Admin see all brokerage records; RERA_AGENT sees strictly own records."""
    roles = get_user_roles(current_user)
    query = db.query(BrokerageRecord)
    if not roles.intersection(FINANCE_ROLES):
        partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id).first()
        if not partner:
            return APIResponse(success=True, message="Retrieved 0 brokerage records", data=[])
        query = query.filter(BrokerageRecord.channel_partner_id == partner.id)

    if booking_id:
        query = query.filter(BrokerageRecord.booking_id == booking_id)
    if status_filter:
        query = query.filter(BrokerageRecord.status == status_filter)

    rows = query.order_by(BrokerageRecord.created_at.desc()).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} brokerage records",
        data=[BrokerageRecordResponse.model_validate(r) for r in rows],
    )


@router.patch("/brokerage/{brokerage_id}/payout", response_model=APIResponse[BrokerageRecordResponse])
def update_brokerage_payout(
    brokerage_id: UUID,
    body: BrokeragePayoutUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Admin only: approve, pay out, or reverse RERA brokerage."""
    record = db.query(BrokerageRecord).filter(BrokerageRecord.id == brokerage_id).with_for_update().first()
    if not record:
        raise NotFoundException("Brokerage record not found")

    if body.status in {"APPROVED", "PAID"}:
        partner = db.get(ChannelPartner, record.channel_partner_id)
        leader = (db.query(LeaderAccount).filter(LeaderAccount.user_id == partner.user_id).first()
                  if partner else None)
        hold = meeting_service.latest_commission_meeting_hold(db, leader.id) if leader else None
        if hold:
            raise AppException("Commission approval and payout are on hold after a missed Leader meeting. "
                               "Attend a later meeting or be marked excused by the Administrator.",
                               status_code=409, error_code="COMMISSION_MEETING_HOLD", details=hold)

    if body.status == "PAID" and not (body.payout_reference or record.payout_reference):
        raise AppException("payout_reference is required when marking brokerage PAID", status_code=400)

    old_status = record.status
    record.status = body.status
    record.approved_by = current_user.id
    if body.payout_reference:
        record.payout_reference = body.payout_reference
    if body.status == "PAID":
        record.payout_date = datetime.now(timezone.utc)
    if body.notes:
        record.notes = body.notes

    log_audit_event(
        db,
        user_id=current_user.id,
        action="BROKERAGE_PAYOUT",
        entity_name="brokerage_ledger",
        entity_id=record.id,
        old_values={"status": old_status},
        new_values={"status": record.status, "payout_reference": record.payout_reference},
    )
    db.commit()
    db.refresh(record)
    return APIResponse(
        success=True,
        message=f"Brokerage record updated to {record.status}",
        data=BrokerageRecordResponse.model_validate(record),
    )
