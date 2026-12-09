"""Customer / Buyer Profile & Profile Status endpoints (/api/v1/customers)."""
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_active_user, get_user_roles, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException, ConflictException, ForbiddenException
from backend.app.core.roles import BACKOFFICE_ROLES, CUSTOMER, FINANCE_ROLES, MEMBER, RERA_AGENT, STAFF_ROLES
from backend.app.models.auth import User
from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.membership import BuyerProfile
from backend.app.schemas.base import APIResponse
from backend.app.schemas.customer import (
    CustomerCreateRequest,
    CustomerDetailResponse,
    CustomerStatusUpdateRequest,
    CustomerUpdateRequest,
)
from backend.app.services.id_sequence_service import next_member_id
from backend.app.services.audit_service import log_audit_event
from backend.app.services.customer_hierarchy_service import (
    choose_sponsor_placement,
    apply_customer_status_update,
    build_buyer_adjacency,
    find_buyer_by_identifier,
    resolve_sponsor_and_agent,
    redact_customer_kyc_for_operations,
    restrict_member_hierarchy,
    serialize_customer_detail,
)

router = APIRouter()


@router.get("", response_model=APIResponse[List[CustomerDetailResponse]])
def list_customers(
    status_filter: Optional[str] = Query(None, alias="status"),
    profile_status: Optional[str] = Query(None),
    kyc_status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """List Customer Profiles scoped by RBAC role with complete KYC, sponsor/agent, plot & status details."""
    roles = get_user_roles(current_user)
    query = db.query(BuyerProfile)

    if not roles.intersection(set(BACKOFFICE_ROLES)):
        if roles.intersection(STAFF_ROLES):
            query = query.filter(BuyerProfile.assigned_staff_id == current_user.id)
        elif RERA_AGENT in roles:
            partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id).first()
            if partner:
                query = query.filter(BuyerProfile.assigned_agent_id == partner.id)
            else:
                query = query.filter(BuyerProfile.user_id == current_user.id)
        else:
            query = query.filter(BuyerProfile.user_id == current_user.id)

    if search:
        term = f"%{search.strip()}%"
        search_columns = [
            BuyerProfile.full_name.ilike(term),
            BuyerProfile.buyer_code.ilike(term),
            BuyerProfile.mobile_number.ilike(term),
            BuyerProfile.email.ilike(term),
        ]
        if not roles.intersection(STAFF_ROLES + [RERA_AGENT, "LEADER"]):
            search_columns.append(BuyerProfile.pan_number.ilike(term))
        query = query.filter(or_(*search_columns))

    if kyc_status:
        query = query.filter(BuyerProfile.kyc_status == kyc_status.strip().upper())

    effective_filter = (profile_status or status_filter or "").strip().upper()
    rows = query.order_by(BuyerProfile.created_at.desc()).all()
    adjacency = build_buyer_adjacency(db)
    serialized = [serialize_customer_detail(db, r, adjacency=adjacency) for r in rows]
    if roles.intersection(STAFF_ROLES + [RERA_AGENT, "LEADER"]):
        serialized = [redact_customer_kyc_for_operations(row) for row in serialized]
    elif roles.intersection({MEMBER, CUSTOMER}):
        serialized = [restrict_member_hierarchy(row) for row in serialized]

    if effective_filter and effective_filter != "ALL":
        serialized = [
            item
            for item in serialized
            if item.profile_status.upper() == effective_filter or item.kyc_status.upper() == effective_filter
        ]

    total = len(serialized)
    paged = serialized[skip : skip + limit]
    return APIResponse(
        success=True,
        message=f"Retrieved {len(paged)} customer profile(s)",
        data=paged,
        meta={"total": total, "skip": skip, "limit": limit},
    )


@router.get("/me", response_model=APIResponse[Optional[CustomerDetailResponse]])
def get_my_customer_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Fetch authenticated customer's own full profile."""
    buyer = db.query(BuyerProfile).filter(BuyerProfile.user_id == current_user.id).first()
    if not buyer:
        return APIResponse(success=True, message="No customer profile registered yet", data=None)
    detail = serialize_customer_detail(db, buyer)
    roles = get_user_roles(current_user)
    if roles.intersection({MEMBER, CUSTOMER}) and not roles.intersection(set(BACKOFFICE_ROLES + STAFF_ROLES + [RERA_AGENT, "LEADER"])):
        detail = restrict_member_hierarchy(detail)
    return APIResponse(
        success=True,
        message="Customer profile loaded",
        data=detail,
    )


@router.get("/{customer_id}", response_model=APIResponse[CustomerDetailResponse])
def get_customer_detail(
    customer_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Fetch single Customer Profile by UUID, user_id, buyer_code, or mobile number."""
    buyer = find_buyer_by_identifier(db, customer_id)
    roles = get_user_roles(current_user)
    if not roles.intersection(set(BACKOFFICE_ROLES)):
        if roles.intersection(STAFF_ROLES):
            if buyer.assigned_staff_id != current_user.id and buyer.user_id != current_user.id:
                raise ForbiddenException("Access restricted to customers assigned to you")
        elif RERA_AGENT in roles:
            partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id).first()
            if not (partner and buyer.assigned_agent_id == partner.id) and buyer.user_id != current_user.id:
                raise ForbiddenException("Access restricted to your assigned customers")
        elif buyer.user_id != current_user.id:
            raise ForbiddenException("Access restricted to your own customer profile")

    detail = serialize_customer_detail(db, buyer)
    if roles.intersection(STAFF_ROLES + [RERA_AGENT, "LEADER"]):
        detail = redact_customer_kyc_for_operations(detail)
    elif roles.intersection({MEMBER, CUSTOMER}):
        detail = restrict_member_hierarchy(detail)
    return APIResponse(
        success=True,
        message="Customer profile retrieved",
        data=detail,
    )


@router.post("", response_model=APIResponse[CustomerDetailResponse], status_code=status.HTTP_201_CREATED)
def create_customer_profile(
    payload: CustomerCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Create a Customer Profile with KYC, Sponsor/RERA Agent link, and initial Profile Status."""
    roles = get_user_roles(current_user)
    is_backoffice = bool(roles.intersection(set(BACKOFFICE_ROLES)))
    is_staff = bool(roles.intersection(STAFF_ROLES))
    can_intake = is_backoffice or is_staff

    cleaned_mobile = "".join(ch for ch in payload.mobile_number if ch.isdigit())[-10:]
    if len(cleaned_mobile) != 10:
        raise AppException("Provide a valid 10-digit mobile number", status_code=400, error_code="INVALID_PHONE")

    existing_mobile = db.query(BuyerProfile).filter(BuyerProfile.mobile_number == cleaned_mobile).first()
    if existing_mobile:
        raise AppException(
            "A customer profile with this mobile number already exists",
            status_code=409,
            error_code="DUPLICATE_CUSTOMER_PHONE",
        )

    linked_user = None
    if can_intake:
        linked_user = db.query(User).filter(User.phone == cleaned_mobile).first()
        if not linked_user and payload.email:
            linked_user = db.query(User).filter(User.email == payload.email.lower()).first()
        if linked_user and linked_user.buyer_profile:
            linked_user = None
    else:
        existing_own = db.query(BuyerProfile).filter(BuyerProfile.user_id == current_user.id).first()
        if existing_own:
            raise AppException("Customer profile already exists for this user", status_code=409, error_code="DUPLICATE_BUYER")
        linked_user = current_user

    if is_staff and (payload.assigned_agent_id or payload.sponsor_code):
        raise ForbiddenException("Staff cannot set RERA partner or sponsor relationships")
    if is_backoffice:
        agent_id, sponsor_buyer_id, sponsor_user_id, sponsor_code = resolve_sponsor_and_agent(
            db,
            sponsor_code=payload.sponsor_code,
            assigned_agent_id=payload.assigned_agent_id,
        )
        placement_side = choose_sponsor_placement(
            db,
            sponsor_buyer_id=sponsor_buyer_id,
            requested_side=payload.placement_side,
        )
    else:
        agent_id, sponsor_buyer_id, sponsor_user_id, sponsor_code = None, None, None, None
        placement_side = None

    assigned_staff_id = current_user.id if is_staff else payload.assigned_staff_id
    if assigned_staff_id is not None:
        assigned_staff = db.query(User).filter(User.id == assigned_staff_id, User.is_active.is_(True)).first()
        if not assigned_staff or not any(role.name in STAFF_ROLES for role in assigned_staff.roles):
            raise AppException("Assigned user must be an active STAFF account", status_code=400, error_code="INVALID_STAFF_ASSIGNMENT")
        if not is_backoffice and assigned_staff_id != current_user.id:
            raise ForbiddenException("Staff may only assign customers to themselves")

    initial_profile_status = payload.profile_status if is_backoffice else "PENDING"
    initial_kyc_status = (
        "VERIFIED"
        if initial_profile_status in {"KYC_VERIFIED", "ACTIVE", "BOOKED", "COMPLETED"}
        else "PENDING"
    )

    buyer = BuyerProfile(
        user_id=linked_user.id if linked_user else None,
        buyer_code=next_member_id(db),
        full_name=payload.full_name.strip(),
        father_or_spouse_name=payload.father_or_spouse_name.strip(),
        dob=payload.dob,
        occupation=payload.occupation,
        mobile_number=cleaned_mobile,
        email=payload.email.lower() if payload.email else None,
        address=payload.address.strip(),
        city=payload.city,
        taluk=payload.taluk,
        district=payload.district,
        state=payload.state,
        pincode=payload.pincode,
        aadhaar_number="".join(ch for ch in payload.aadhaar_number if ch.isdigit()) or payload.aadhaar_number,
        pan_number=payload.pan_number.strip().upper() if payload.pan_number else None,
        bank_name=payload.bank_name,
        bank_account_number=payload.bank_account_number,
        bank_ifsc=payload.bank_ifsc.strip().upper() if payload.bank_ifsc else None,
        bank_branch=payload.bank_branch,
        co_applicant_name=payload.co_applicant_name,
        co_applicant_relationship=payload.co_applicant_relationship,
        nominee_name=payload.nominee_name,
        nominee_relationship=payload.nominee_relationship,
        kyc_status=initial_kyc_status,
        profile_status=initial_profile_status,
        assigned_agent_id=agent_id,
        assigned_staff_id=assigned_staff_id,
        sponsor_buyer_id=sponsor_buyer_id,
        sponsor_user_id=sponsor_user_id,
        sponsor_code=sponsor_code,
        placement_side=placement_side,
        tree_stage=payload.tree_stage,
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
            "profile_status": buyer.profile_status,
            "sponsor_code": buyer.sponsor_code,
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
        message="Customer profile created successfully",
        data=serialize_customer_detail(db, buyer),
    )


@router.patch("/{customer_id}", response_model=APIResponse[CustomerDetailResponse])
def update_customer_profile(
    customer_id: str,
    payload: CustomerUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Update Customer Profile attributes (status transitions restricted to Backoffice/Finance roles)."""
    buyer = find_buyer_by_identifier(db, customer_id)
    roles = get_user_roles(current_user)
    is_backoffice = bool(roles.intersection(set(BACKOFFICE_ROLES)))
    is_staff = bool(roles.intersection(STAFF_ROLES))

    if not is_backoffice and buyer.user_id != current_user.id and not (is_staff and buyer.assigned_staff_id == current_user.id):
        raise ForbiddenException("Access denied to update this customer profile")

    updates = payload.model_dump(exclude_unset=True)
    if is_staff:
        allowed_staff_updates = {"full_name", "mobile_number", "email", "address", "city", "taluk", "district", "state", "pincode"}
        if set(updates) - allowed_staff_updates:
            raise ForbiddenException("Staff may update only basic contact details for assigned customers")
    if "assigned_staff_id" in updates:
        if not is_backoffice:
            raise ForbiddenException("Only Backoffice roles can reassign staff ownership")
        new_staff_id = updates["assigned_staff_id"]
        if new_staff_id is not None:
            assigned_staff = db.query(User).filter(User.id == new_staff_id, User.is_active.is_(True)).first()
            if not assigned_staff or not any(role.name in STAFF_ROLES for role in assigned_staff.roles):
                raise AppException("Assigned user must be an active STAFF account", status_code=400, error_code="INVALID_STAFF_ASSIGNMENT")
        buyer.assigned_staff_id = new_staff_id
    if "profile_status" in updates and updates["profile_status"] is not None:
        if not roles.intersection(set(FINANCE_ROLES)):
            raise ForbiddenException("Only Admin or Accounts can change verified Customer Profile Status")

    if "sponsor_code" in updates or "assigned_agent_id" in updates:
        if not is_backoffice:
            raise ForbiddenException("Only Backoffice staff can reassign agent or sponsor links")
        agent_id, sponsor_buyer_id, sponsor_user_id, sponsor_code = resolve_sponsor_and_agent(
            db,
            sponsor_code=updates.get("sponsor_code", buyer.sponsor_code),
            assigned_agent_id=updates.get("assigned_agent_id", buyer.assigned_agent_id),
            exclude_buyer_id=buyer.id,
        )
        buyer.assigned_agent_id = agent_id
        buyer.sponsor_buyer_id = sponsor_buyer_id
        buyer.sponsor_user_id = sponsor_user_id
        buyer.sponsor_code = sponsor_code
    if "placement_side" in updates or "sponsor_code" in updates or "assigned_agent_id" in updates:
        buyer.placement_side = choose_sponsor_placement(
            db,
            sponsor_buyer_id=buyer.sponsor_buyer_id,
            requested_side=updates.get("placement_side", buyer.placement_side),
            exclude_buyer_id=buyer.id,
        )

    for field_name in (
        "full_name",
        "father_or_spouse_name",
        "email",
        "address",
        "city",
        "taluk",
        "district",
        "state",
        "pincode",
        "pan_number",
        "bank_name",
        "bank_account_number",
        "bank_ifsc",
        "bank_branch",
        "nominee_name",
        "nominee_relationship",
        "tree_stage",
        "kyc_notes",
    ):
        if field_name in updates and updates[field_name] is not None:
            val = updates[field_name]
            if field_name == "email" and isinstance(val, str):
                val = val.lower()
            elif field_name in {"pan_number", "bank_ifsc"} and isinstance(val, str):
                val = val.strip().upper()
            setattr(buyer, field_name, val)

    if "mobile_number" in updates and updates["mobile_number"]:
        cleaned_mobile = "".join(ch for ch in updates["mobile_number"] if ch.isdigit())[-10:]
        if len(cleaned_mobile) == 10:
            buyer.mobile_number = cleaned_mobile

    if "profile_status" in updates and updates["profile_status"]:
        apply_customer_status_update(
            db,
            buyer,
            profile_status=updates["profile_status"],
            actor=current_user,
            notes=None,
        )
    else:
        log_audit_event(
            db,
            user_id=current_user.id,
            action="UPDATE",
            entity_name="buyer_profiles",
            entity_id=buyer.id,
            new_values={"buyer_code": buyer.buyer_code},
        )
        db.commit()
        db.refresh(buyer)

    return APIResponse(
        success=True,
        message="Customer profile updated successfully",
        data=serialize_customer_detail(db, buyer),
    )


@router.patch("/{customer_id}/status", response_model=APIResponse[CustomerDetailResponse])
def update_customer_profile_status(
    customer_id: str,
    payload: CustomerStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(FINANCE_ROLES)),
):
    """Admin/Accounts: Update Customer Profile Status (`PENDING`, `KYC_VERIFIED`, `ACTIVE`, `BOOKED`, `COMPLETED`)."""
    buyer = find_buyer_by_identifier(db, customer_id)
    updated = apply_customer_status_update(
        db,
        buyer,
        profile_status=payload.profile_status,
        actor=current_user,
        kyc_notes=payload.kyc_notes,
    )
    return APIResponse(
        success=True,
        message=f"Customer profile status updated to {updated.profile_status}",
        data=serialize_customer_detail(db, updated),
    )


@router.delete("/{customer_id}", response_model=APIResponse[CustomerDetailResponse])
def archive_customer_profile(
    customer_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(FINANCE_ROLES)),
):
    """Admin/Accounts: Soft-archive a customer profile while preserving audit & ledger history."""
    buyer = find_buyer_by_identifier(db, customer_id)
    updated = apply_customer_status_update(
        db,
        buyer,
        profile_status="PENDING",
        actor=current_user,
        kyc_notes="Archived by Administration",
    )
    return APIResponse(
        success=True,
        message="Customer profile archived successfully",
        data=serialize_customer_detail(db, updated),
    )
