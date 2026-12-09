"""Plot Buyer Profile & KYC Onboarding Vault Module (replaces legacy MLM subscriptions)."""
from datetime import datetime, timezone, timedelta
import secrets
from typing import Dict, Any
import hashlib
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from backend.app.api.deps import get_current_active_user, get_user_roles, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException, ConflictException, ForbiddenException, NotFoundException
from backend.app.core.roles import ADMIN_ROLES, BACKOFFICE_ROLES, CUSTOMER, MEMBER
from backend.app.models.auth import Role, User, UserProfile
from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.document_record import DocumentRecord
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.membership import BuyerProfile
from backend.app.models.registration import RegistrationActivationToken, RegistrationApprovalHistory
from backend.app.models.system import Notification
from backend.app.schemas.base import APIResponse
from backend.app.schemas.enterprise import BuyerKYCReview, BuyerProfileCreate, BuyerProfileResponse, MemberApplicationCreate, RegistrationReviewDecision, RegistrationSetPassword
from backend.app.services.id_sequence_service import next_member_id
from backend.app.services.audit_service import log_audit_event
from backend.app.services.booking_service import generate_code
from backend.app.services.customer_hierarchy_service import choose_sponsor_placement, resolve_sponsor_and_agent
from backend.app.services.registration_workflow_service import hash_activation_token, issue_activation_token, notify_admins, notify_user, record_approval
from backend.app.core.security import get_password_hash

router = APIRouter()


def _document(db: Session, *, buyer_id: UUID, user_id: UUID, doc_type: str, file_url: str, title: str) -> DocumentRecord:
    row = DocumentRecord(
        title=title,
        document_type=doc_type,
        buyer_id=buyer_id,
        uploaded_by=user_id,
        approval_number="MEMBER-APPLICATION",
        issuing_authority="Applicant submission",
        file_url=file_url,
        file_size_bytes=0,
        is_public=False,
        verification_status="PENDING",
        is_verified=False,
    )
    db.add(row)
    return row


@router.post("/apply", status_code=status.HTTP_201_CREATED)
def submit_member_application(body: MemberApplicationCreate, db: Session = Depends(get_db)):
    """Create a pending, passwordless member application after validating its referral chain."""
    email = str(body.email).lower().strip()
    if db.query(User.id).filter(User.email == email).first() or db.query(BuyerProfile.id).filter(
        BuyerProfile.email == email
    ).first():
        raise ConflictException("This email address is already registered")
    if db.query(User.id).filter(User.phone == body.mobile_number).first() or db.query(BuyerProfile.id).filter(
        BuyerProfile.mobile_number == body.mobile_number
    ).first():
        raise ConflictException("This mobile number is already registered")
    if not body.referral_reference_id.startswith(("SRC-L-", "SRC-M-")):
        raise AppException("Enter a valid server-issued referral reference ID", status_code=400, error_code="INVALID_REFERRAL")
    agent_id, sponsor_buyer_id, sponsor_user_id, sponsor_code = resolve_sponsor_and_agent(
        db, sponsor_code=body.referral_reference_id, assigned_agent_id=None
    )
    if not agent_id:
        raise AppException("This referral is not linked to an eligible Leader", status_code=400, error_code="INELIGIBLE_REFERRAL")
    partner = db.query(ChannelPartner).filter(
        ChannelPartner.id == agent_id,
        ChannelPartner.is_active.is_(True),
        ChannelPartner.verification_status == "VERIFIED",
    ).first()
    if not partner:
        raise AppException("The referring Leader is not active and verified", status_code=400, error_code="INELIGIBLE_REFERRAL")

    customer_role = db.query(Role).filter(Role.name == CUSTOMER).first()
    member_role = db.query(Role).filter(Role.name == MEMBER).first()
    if not customer_role or not member_role:
        raise AppException("Member roles are not seeded", status_code=500, error_code="ROLES_NOT_SEEDED")
    user = User(
        email=email,
        phone=body.mobile_number,
        full_name=body.full_name.strip(),
        hashed_password=get_password_hash(secrets.token_urlsafe(48)),
        is_active=False,
        is_verified=False,
        roles=[customer_role, member_role],
    )
    db.add(user)
    db.flush()
    db.add(UserProfile(user_id=user.id))
    buyer = BuyerProfile(
        user_id=user.id,
        buyer_code=next_member_id(db),
        full_name=body.full_name.strip(),
        father_or_spouse_name=body.father_or_spouse_name.strip(),
        mobile_number=body.mobile_number,
        email=email,
        address=body.address.strip(),
        city=body.city,
        district=body.district,
        aadhaar_number=body.aadhaar_number,
        pan_number=body.pan_number,
        assigned_agent_id=agent_id,
        sponsor_buyer_id=sponsor_buyer_id,
        sponsor_user_id=sponsor_user_id,
        sponsor_code=sponsor_code,
        placement_side=choose_sponsor_placement(db, sponsor_buyer_id=sponsor_buyer_id, requested_side=None),
        kyc_status="PENDING",
        profile_status="PENDING",
        leader_review_status="PENDING",
        activation_required=True,
    )
    db.add(buyer)
    db.flush()
    _document(db, buyer_id=buyer.id, user_id=user.id, doc_type="KYC_AADHAAR", file_url=body.aadhaar_document_url, title="Member Aadhaar Proof")
    _document(db, buyer_id=buyer.id, user_id=user.id, doc_type="KYC_ADDRESS", file_url=body.address_document_url, title="Member Address Proof")
    if body.pan_document_url:
        _document(db, buyer_id=buyer.id, user_id=user.id, doc_type="KYC_PAN", file_url=body.pan_document_url, title="Member PAN Proof")
    record_approval(db, subject_type="MEMBER", subject_id=buyer.id, stage="APPLICATION", decision="SUBMITTED")
    log_audit_event(db, user_id=None, action="MEMBER_APPLICATION_SUBMITTED", entity_name="buyer_profiles", entity_id=buyer.id,
                    new_values={"buyer_code": buyer.buyer_code, "referral_reference_id": buyer.referral_reference_id, "assigned_agent_id": str(agent_id)})
    notify_user(db, partner.user_id, "Member application awaiting review", f"A member application ({buyer.buyer_code}) is assigned to your Leader account.")
    notify_admins(db, "Member application submitted", f"Member application {buyer.buyer_code} is awaiting Leader review.")
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException("Email or mobile number is already registered") from exc
    return APIResponse(success=True, message="Application submitted for Leader review", data={
        "application_id": str(buyer.id), "member_id": buyer.buyer_code,
        "referral_reference_id": buyer.referral_reference_id,
        "leader_review_status": buyer.leader_review_status, "kyc_status": buyer.kyc_status,
    })


@router.get("/applications")
def list_registration_applications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    roles = get_user_roles(current_user)
    if roles.intersection(ADMIN_ROLES):
        query = db.query(BuyerProfile).filter(BuyerProfile.activation_required.is_(True))
    elif roles.intersection({"LEADER", "RERA_AGENT"}):
        partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id,
            ChannelPartner.is_active.is_(True), ChannelPartner.verification_status == "VERIFIED").first()
        if not partner:
            raise ForbiddenException("An active, verified Leader account is required")
        query = db.query(BuyerProfile).filter(BuyerProfile.activation_required.is_(True), BuyerProfile.assigned_agent_id == partner.id)
    else:
        raise ForbiddenException("Only assigned Leaders and Admin can review applications")
    rows = query.order_by(BuyerProfile.created_at.asc()).all()
    data = [{
        "application_id": str(row.id), "member_id": row.buyer_code,
        "referral_reference_id": row.referral_reference_id, "full_name": row.full_name,
        "email": row.email, "mobile_number": row.mobile_number,
        "aadhaar_number": "XXXX-XXXX-" + row.aadhaar_number[-4:],
        "leader_review_status": row.leader_review_status, "kyc_status": row.kyc_status,
        "created_at": row.created_at.isoformat(),
        "documents": [{"id": str(doc.id), "document_type": doc.document_type,
                       "verification_status": doc.verification_status}
                      for doc in db.query(DocumentRecord).filter(DocumentRecord.buyer_id == row.id,
                          DocumentRecord.document_type.in_({"KYC_AADHAAR", "KYC_ADDRESS", "KYC_PAN"})).all()],
    } for row in rows]
    return APIResponse(success=True, message=f"Retrieved {len(data)} applications", data=data)


@router.patch("/applications/{buyer_id}/leader-review")
def leader_review_application(
    buyer_id: UUID,
    body: RegistrationReviewDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id,
        ChannelPartner.is_active.is_(True), ChannelPartner.verification_status == "VERIFIED").first()
    if not partner or not get_user_roles(current_user).intersection({"LEADER", "RERA_AGENT"}):
        raise ForbiddenException("An active, verified Leader account is required")
    buyer = db.query(BuyerProfile).filter(BuyerProfile.id == buyer_id,
        BuyerProfile.assigned_agent_id == partner.id).with_for_update().first()
    if not buyer or not buyer.activation_required:
        raise NotFoundException("Assigned member application not found")
    if buyer.leader_review_status != "PENDING":
        raise ConflictException("This application has already received Leader review")
    decision = body.decision
    now = datetime.now(timezone.utc)
    buyer.leader_review_status = decision
    buyer.leader_reviewed_by = current_user.id
    buyer.leader_reviewed_at = now
    buyer.leader_rejection_reason = body.reason if decision == "REJECTED" else None
    applicant = db.query(User).filter(User.id == buyer.user_id).with_for_update().first()
    if decision == "REJECTED":
        buyer.kyc_status = "REJECTED"
        if applicant:
            applicant.is_active = False
            applicant.is_verified = False
        notify_user(db, buyer.user_id, "Member application not approved", body.reason or "Please contact the company for details.")
    else:
        notify_admins(db, "Member application ready for Admin review", f"{buyer.buyer_code} passed Leader review and awaits final KYC verification.")
        notify_user(db, buyer.user_id, "Leader review complete", "Your application passed Leader review and is awaiting Admin verification.")
    record_approval(db, subject_type="MEMBER", subject_id=buyer.id, stage="LEADER_REVIEW", decision=decision,
                    actor_user_id=current_user.id, reason=body.reason)
    log_audit_event(db, user_id=current_user.id, action="MEMBER_LEADER_REVIEW", entity_name="buyer_profiles", entity_id=buyer.id,
                    old_values={"leader_review_status": "PENDING"}, new_values={"leader_review_status": decision, "reason": body.reason})
    db.commit()
    return APIResponse(success=True, message=f"Leader review {decision.lower()}", data={"application_id": str(buyer.id), "leader_review_status": decision})


@router.get("/applications/{buyer_id}/history")
def member_application_history(buyer_id: UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    buyer = db.query(BuyerProfile).filter(BuyerProfile.id == buyer_id).first()
    if not buyer:
        raise NotFoundException("Member application not found")
    roles = get_user_roles(current_user)
    allowed = buyer.user_id == current_user.id or bool(roles.intersection(ADMIN_ROLES))
    partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id).first()
    allowed = allowed or bool(partner and partner.id == buyer.assigned_agent_id and roles.intersection({"LEADER", "RERA_AGENT"}))
    if not allowed:
        raise ForbiddenException("Cannot view this application's history")
    rows = db.query(RegistrationApprovalHistory).filter(RegistrationApprovalHistory.subject_type == "MEMBER",
        RegistrationApprovalHistory.subject_id == str(buyer.id)).order_by(RegistrationApprovalHistory.created_at.asc()).all()
    return APIResponse(success=True, data=[{"stage": r.stage, "decision": r.decision, "reason": r.reason,
        "actor_user_id": str(r.actor_user_id) if r.actor_user_id else None, "created_at": r.created_at.isoformat()} for r in rows])


@router.post("/buyers", response_model=APIResponse[BuyerProfileResponse], status_code=status.HTTP_201_CREATED)
def create_buyer_profile(
    buyer_in: BuyerProfileCreate,
    user_id: Optional[UUID] = Query(None, description="Optional target user UUID for backoffice intake"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Create a statutory Plot Buyer Profile linked to Aadhaar/PAN KYC (no subscription or joining fees)."""
    roles = get_user_roles(current_user)
    is_backoffice = bool(roles.intersection(BACKOFFICE_ROLES))
    if not is_backoffice and not roles.intersection({CUSTOMER, MEMBER}):
        raise ForbiddenException("Only members or authorized backoffice staff can create a buyer profile")

    target_user_id = current_user.id
    if is_backoffice and user_id is not None:
        target_user = db.query(User).filter(User.id == user_id).first()
        if not target_user:
            raise NotFoundException("Target user not found")
        target_user_id = target_user.id
    elif is_backoffice and buyer_in.email:
        matched_user = db.query(User).filter(User.email == buyer_in.email.lower().strip()).first()
        target_user_id = matched_user.id if matched_user else None

    if target_user_id and db.query(BuyerProfile).filter(BuyerProfile.user_id == target_user_id).first():
        raise ConflictException("A buyer KYC profile already exists for this user")

    if db.query(BuyerProfile).filter(BuyerProfile.mobile_number == buyer_in.mobile_number).first():
        raise ConflictException("A buyer profile with this mobile number already exists")

    if buyer_in.sponsor_code and not is_backoffice and not buyer_in.sponsor_code.startswith(("SRC-L-", "SRC-M-")):
        raise ForbiddenException("Use a server-issued referral reference ID")
    agent_id, sponsor_buyer_id, sponsor_user_id, resolved_sponsor_code = resolve_sponsor_and_agent(
        db, sponsor_code=buyer_in.sponsor_code, assigned_agent_id=None
    ) if buyer_in.sponsor_code else (None, None, None, None)
    placement_side = choose_sponsor_placement(
        db, sponsor_buyer_id=sponsor_buyer_id, requested_side=buyer_in.placement_side
    )

    buyer = BuyerProfile(
        user_id=target_user_id,
        buyer_code=next_member_id(db),
        assigned_agent_id=agent_id,
        sponsor_buyer_id=sponsor_buyer_id,
        sponsor_user_id=sponsor_user_id,
        sponsor_code=resolved_sponsor_code,
        placement_side=placement_side,
        full_name=buyer_in.full_name,
        father_or_spouse_name=buyer_in.father_or_spouse_name,
        dob=buyer_in.dob,
        occupation=buyer_in.occupation,
        mobile_number=buyer_in.mobile_number,
        email=buyer_in.email or (current_user.email if target_user_id == current_user.id else None),
        address=buyer_in.address,
        city=buyer_in.city,
        taluk=buyer_in.taluk,
        district=buyer_in.district,
        state=buyer_in.state,
        pincode=buyer_in.pincode,
        aadhaar_number=buyer_in.aadhaar_number,
        pan_number=buyer_in.pan_number,
        bank_name=buyer_in.bank_name,
        bank_account_number=buyer_in.bank_account_number,
        bank_ifsc=buyer_in.bank_ifsc,
        bank_branch=buyer_in.bank_branch,
        co_applicant_name=buyer_in.co_applicant_name,
        co_applicant_relationship=buyer_in.co_applicant_relationship,
        nominee_name=buyer_in.nominee_name,
        nominee_relationship=buyer_in.nominee_relationship,
        kyc_status="PENDING",
    )
    db.add(buyer)
    db.flush()

    log_audit_event(
        db,
        user_id=current_user.id,
        action="CREATE",
        entity_name="buyer_profiles",
        entity_id=buyer.id,
        new_values={
            "buyer_code": buyer.buyer_code,
            "referral_reference_id": buyer.referral_reference_id,
            "full_name": buyer.full_name,
            "kyc_status": buyer.kyc_status,
        },
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException("Member reference or sponsor placement already exists") from exc
    db.refresh(buyer)
    return APIResponse(
        success=True,
        message=f"Buyer profile created ({buyer.buyer_code})",
        data=BuyerProfileResponse.model_validate(buyer),
    )


@router.get("/buyers/my-profile")
def get_my_buyer_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Retrieve authenticated buyer's KYC profile and summary of direct plot bookings."""
    buyer = db.query(BuyerProfile).filter(BuyerProfile.user_id == current_user.id).first()
    if not buyer:
        return APIResponse(
            success=True,
            message="No buyer KYC profile registered yet",
            data={"has_profile": False},
        )

    bookings = (
        db.query(PlotBooking)
        .filter(PlotBooking.buyer_id == buyer.id)
        .order_by(PlotBooking.created_at.desc())
        .all()
    )
    return APIResponse(
        success=True,
        message="Buyer profile retrieved",
        data={
            "has_profile": True,
            "profile": BuyerProfileResponse.model_validate(buyer),
            "bookings_count": len(bookings),
            "active_booking_numbers": [b.booking_number for b in bookings if b.booking_status != "CANCELLED"],
        },
    )


@router.get("/buyers", response_model=APIResponse[List[BuyerProfileResponse]])
def list_buyer_profiles(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    kyc_status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(BACKOFFICE_ROLES)),
):
    """Backoffice: List plot buyer KYC profiles."""
    query = db.query(BuyerProfile)
    if kyc_status:
        query = query.filter(BuyerProfile.kyc_status == kyc_status)
    total = query.count()
    rows = query.order_by(BuyerProfile.created_at.desc()).offset(skip).limit(limit).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} buyer profiles",
        data=[BuyerProfileResponse.model_validate(r) for r in rows],
        meta={"total": total, "skip": skip, "limit": limit},
    )


@router.get("/buyers/{buyer_id}", response_model=APIResponse[BuyerProfileResponse])
def get_buyer_profile(
    buyer_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    buyer = db.query(BuyerProfile).filter(BuyerProfile.id == buyer_id).first()
    if not buyer:
        raise NotFoundException("Buyer profile not found")

    roles = get_user_roles(current_user)
    if not roles.intersection(BACKOFFICE_ROLES) and buyer.user_id != current_user.id:
        raise ForbiddenException("Access denied to this buyer profile")

    return APIResponse(
        success=True,
        message="Buyer profile retrieved",
        data=BuyerProfileResponse.model_validate(buyer),
    )


@router.patch("/buyers/{buyer_id}/kyc-status")
def review_buyer_kyc(
    buyer_id: UUID,
    body: BuyerKYCReview,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Admin/Super Admin: Verify or reject buyer Aadhaar/PAN/Bank KYC with audit log."""
    buyer = db.query(BuyerProfile).filter(BuyerProfile.id == buyer_id).with_for_update().first()
    if not buyer:
        raise NotFoundException("Buyer profile not found")

    if buyer.activation_required and body.kyc_status == "VERIFIED":
        if buyer.leader_review_status != "APPROVED":
            raise ConflictException("Leader approval is required before final Admin verification")
        required_docs = {"KYC_AADHAAR", "KYC_ADDRESS"}
        if buyer.pan_number:
            required_docs.add("KYC_PAN")
        verified_types = {row[0] for row in db.query(DocumentRecord.document_type).filter(
            DocumentRecord.buyer_id == buyer.id,
            DocumentRecord.document_type.in_(required_docs),
            DocumentRecord.is_verified.is_(True),
        ).all()}
        if not required_docs.issubset(verified_types):
            raise ConflictException("All required identity documents must be verified before approval")
    old_status = buyer.kyc_status
    linked_user = db.query(User).filter(User.id == buyer.user_id).first() if buyer.user_id else None
    old_user_verified = linked_user.is_verified if linked_user else None
    buyer.kyc_status = body.kyc_status
    if linked_user:
        if buyer.activation_required:
            linked_user.is_verified = False
            linked_user.is_active = False
        else:
            linked_user.is_verified = body.kyc_status == "VERIFIED"
    buyer.verified_by = current_user.id
    buyer.verified_at = datetime.now(timezone.utc)
    if body.kyc_notes is not None:
        buyer.kyc_notes = body.kyc_notes

    activation_token = None
    activation_expires_at = None
    if buyer.activation_required:
        decision = "APPROVED" if body.kyc_status == "VERIFIED" else "REJECTED"
        record_approval(db, subject_type="MEMBER", subject_id=buyer.id, stage="ADMIN_VERIFICATION",
                        decision=decision, actor_user_id=current_user.id,
                        reason=body.kyc_notes if decision == "REJECTED" else None)
        if decision == "APPROVED" and linked_user:
            buyer.profile_status = "KYC_VERIFIED"
            activation_token, activation_expires_at = issue_activation_token(db, linked_user.id, "MEMBER")
            notify_user(db, linked_user.id, "Member application approved", "Your application and identity documents are approved. Use the secure activation link to set your password.")
        elif linked_user:
            notify_user(db, linked_user.id, "Member application rejected", body.kyc_notes or "Your application was not approved. Please contact the company.")

    log_audit_event(
        db,
        user_id=current_user.id,
        action="KYC_REVIEW",
        entity_name="buyer_profiles",
        entity_id=buyer.id,
        old_values={"kyc_status": old_status, "user_is_verified": old_user_verified},
        new_values={"kyc_status": buyer.kyc_status, "kyc_notes": buyer.kyc_notes, "user_is_verified": linked_user.is_verified if linked_user else None},
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException("Unable to finalize member approval") from exc
    db.refresh(buyer)
    data = BuyerProfileResponse.model_validate(buyer).model_dump(mode="json")
    if activation_token:
        data.update({
            "activation_path": "/auth/activate?token=" + activation_token,
            "activation_token": activation_token,
            "activation_expires_at": activation_expires_at.isoformat() if activation_expires_at else None,
        })
    return APIResponse(success=True, message=f"Buyer KYC status updated to {buyer.kyc_status}", data=data)


@router.post("/activate")
def activate_registration(body: RegistrationSetPassword, db: Session = Depends(get_db)):
    """Consume a one-use, expiring approval token and let the applicant choose a password."""
    now = datetime.now(timezone.utc)
    token = db.query(RegistrationActivationToken).filter(
        RegistrationActivationToken.token_hash == hash_activation_token(body.token)
    ).with_for_update().first()
    if not token or token.used_at is not None:
        raise AppException("Activation link is invalid or already used", status_code=400, error_code="INVALID_ACTIVATION")
    expiry = token.expires_at if token.expires_at.tzinfo else token.expires_at.replace(tzinfo=timezone.utc)
    if expiry <= now:
        raise AppException("Activation link has expired", status_code=410, error_code="ACTIVATION_EXPIRED")
    user = db.query(User).filter(User.id == token.user_id).with_for_update().first()
    if not user:
        raise NotFoundException("Applicant account not found")
    if token.purpose == "MEMBER":
        buyer = db.query(BuyerProfile).filter(BuyerProfile.user_id == user.id).first()
        if not buyer or not buyer.activation_required or buyer.kyc_status != "VERIFIED" or buyer.leader_review_status != "APPROVED":
            raise ConflictException("All member approval stages must complete before activation")
    elif token.purpose == "LEADER":
        partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == user.id).first()
        if not partner or partner.verification_status != "VERIFIED":
            raise ConflictException("Leader verification must complete before activation")
    else:
        raise AppException("Unsupported activation type", status_code=400, error_code="INVALID_ACTIVATION")
    consumed = db.query(RegistrationActivationToken).filter(
        RegistrationActivationToken.id == token.id,
        RegistrationActivationToken.used_at.is_(None),
        RegistrationActivationToken.expires_at > now,
    ).update({RegistrationActivationToken.used_at: now}, synchronize_session=False)
    if consumed != 1:
        db.rollback()
        raise AppException("Activation link was already used", status_code=400, error_code="INVALID_ACTIVATION")
    user.hashed_password = get_password_hash(body.password)
    user.is_active = True
    user.is_verified = True
    if token.purpose == "LEADER":
        partner.is_active = True
    else:
        buyer.profile_status = "ACTIVE"
    record_approval(db, subject_type=token.purpose, subject_id=(buyer.id if token.purpose == "MEMBER" else partner.id),
                    stage="ACCOUNT_ACTIVATION", decision="COMPLETED", actor_user_id=user.id)
    log_audit_event(db, user_id=user.id, action="ACCOUNT_ACTIVATED", entity_name="users", entity_id=user.id,
                    new_values={"purpose": token.purpose, "is_active": True, "is_verified": True})
    notify_user(db, user.id, "Account activated", "Your account is active. You can now sign in securely.")
    db.commit()
    return APIResponse(success=True, message="Account activated. You may now sign in.", data={"activated": True})


@router.post("/buyers/{buyer_id}/activation-link")
def resend_member_activation_link(
    buyer_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    buyer = db.query(BuyerProfile).filter(BuyerProfile.id == buyer_id).with_for_update().first()
    if not buyer or not buyer.activation_required or buyer.kyc_status != "VERIFIED" or buyer.leader_review_status != "APPROVED":
        raise NotFoundException("Fully approved member application not found")
    user = db.query(User).filter(User.id == buyer.user_id).with_for_update().first()
    if not user or user.is_active:
        raise ConflictException("Activation link is only available to an approved, inactive applicant")
    raw, expires = issue_activation_token(db, user.id, "MEMBER")
    notify_user(db, user.id, "New account activation link", "A new secure activation link has been generated. Any earlier link is no longer valid.")
    record_approval(db, subject_type="MEMBER", subject_id=buyer.id, stage="ACTIVATION_LINK", decision="RESENT", actor_user_id=current_user.id)
    log_audit_event(db, user_id=current_user.id, action="ACTIVATION_LINK_ISSUED", entity_name="buyer_profiles", entity_id=buyer.id,
                    new_values={"expires_at": expires.isoformat()})
    db.commit()
    return APIResponse(success=True, message="Activation link generated", data={
        "activation_path": "/auth/activate?token=" + raw, "activation_token": raw, "expires_at": expires.isoformat(),
    })


@router.get("/schemes", response_model=APIResponse[List[dict]])
def get_internal_schemes(current_user: User = Depends(require_roles(ADMIN_ROLES))):
    """Return legacy tier configuration only to authorized administrators."""
    tiers = [
        {"stage": 1, "name": "1st Step - Primary", "joining_fee": 10000, "plot_sqft": 1500},
        {"stage": 2, "name": "2nd Step - Silver", "joining_fee": 20000, "plot_sqft": 2000},
        {"stage": 3, "name": "3rd Step - Gold", "joining_fee": 50000, "plot_sqft": 2400},
        {"stage": 4, "name": "4th Step - Diamond", "joining_fee": 100000, "plot_sqft": 3000},
        {"stage": 5, "name": "5th Step - Platinum", "joining_fee": 150000, "plot_sqft": 4000},
        {"stage": 6, "name": "6th Step - Crown", "joining_fee": 200000, "plot_sqft": 5000},
    ]
    return APIResponse(success=True, data=tiers)
