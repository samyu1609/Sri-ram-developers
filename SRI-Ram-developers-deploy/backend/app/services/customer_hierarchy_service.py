"""Shared Buyer / Customer Profile & Compliant Visual Hierarchy Service.

Provides:
  - Unified Customer Detail serialization with Aadhaar masking and live plot/stage summaries
  - Profile status lifecycle updates (`PENDING`, `KYC_VERIFIED`, `ACTIVE`, `BOOKED`, `COMPLETED`)
  - Sponsor / Channel-Partner visual hierarchy tree construction without multi-level payouts
    (monetary RERA brokerage remains strictly single-level on verified direct plot sales).
"""
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple
from uuid import UUID
from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend.app.core.exceptions import AppException, NotFoundException
from backend.app.models.auth import User
from backend.app.models.channel_partner import BrokerageRecord, ChannelPartner
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.membership import BuyerProfile
from backend.app.models.stage import BookingMilestone
from backend.app.schemas.customer import CustomerDetailResponse, CustomerPlotSummary
from backend.app.services.audit_service import log_audit_event

VALID_PROFILE_STATUSES = {
    "PENDING",
    "KYC_VERIFIED",
    "ACTIVE",
    "BOOKED",
    "COMPLETED",
}


def mask_aadhaar(value: Optional[str]) -> str:
    digits = "".join(ch for ch in (value or "") if ch.isdigit())
    if len(digits) >= 4:
        return f"XXXX-XXXX-{digits[-4:]}"
    return "XXXX-XXXX-XXXX"


def resolve_sponsor_and_agent(
    db: Session,
    *,
    sponsor_code: Optional[str],
    assigned_agent_id: Optional[UUID],
    exclude_buyer_id: Optional[UUID] = None,
) -> Tuple[Optional[UUID], Optional[UUID], Optional[UUID], Optional[str]]:
    """Resolve sponsor buyer, sponsor user, and assigned RERA channel partner cleanly."""
    resolved_agent_id = assigned_agent_id
    resolved_sponsor_buyer_id: Optional[UUID] = None
    resolved_sponsor_user_id: Optional[UUID] = None
    resolved_code = sponsor_code.strip() if sponsor_code and sponsor_code.strip() else None

    if resolved_agent_id is not None:
        partner = db.query(ChannelPartner).filter(ChannelPartner.id == resolved_agent_id).first()
        if not partner:
            raise AppException(
                "Assigned RERA channel partner not found",
                status_code=404,
                error_code="AGENT_NOT_FOUND",
            )
        if not resolved_code:
            resolved_code = partner.partner_code
        if not resolved_sponsor_user_id:
            resolved_sponsor_user_id = partner.user_id

    if resolved_code:
        # 1. Match opaque referral reference or legacy buyer/member code.
        sponsor_buyer = (
            db.query(BuyerProfile)
            .filter(
                or_(
                    BuyerProfile.referral_reference_id == resolved_code,
                    BuyerProfile.buyer_code == resolved_code,
                )
            )
            .first()
        )
        if sponsor_buyer and sponsor_buyer.id == exclude_buyer_id:
            raise AppException("A member cannot sponsor itself", status_code=400, error_code="INVALID_REFERRAL")
        if sponsor_buyer:
            sponsor_user = db.query(User).filter(User.id == sponsor_buyer.user_id).first() if sponsor_buyer.user_id else None
            if (not sponsor_user or not sponsor_user.is_active or not sponsor_user.is_verified
                    or sponsor_buyer.kyc_status != "VERIFIED"):
                raise AppException("The referring Member is not active and verified", status_code=400, error_code="INVALID_REFERRAL")
            resolved_sponsor_buyer_id = sponsor_buyer.id
            resolved_sponsor_user_id = sponsor_buyer.user_id
            resolved_code = sponsor_buyer.referral_reference_id
            if resolved_agent_id is None and sponsor_buyer.assigned_agent_id:
                resolved_agent_id = sponsor_buyer.assigned_agent_id
        else:
            # 2. Match ChannelPartner by partner_code or RERA registration
            partner = (
                db.query(ChannelPartner)
                .filter(
                    or_(
                        ChannelPartner.referral_reference_id == resolved_code,
                        ChannelPartner.partner_code == resolved_code,
                        ChannelPartner.rera_registration_number == resolved_code,
                    )
                )
                .first()
            )
            if partner:
                resolved_agent_id = resolved_agent_id or partner.id
                resolved_sponsor_user_id = partner.user_id
                resolved_code = partner.partner_code
            else:
                # Phone/email are deliberately not accepted as referral identifiers.
                pass

    if resolved_sponsor_buyer_id is not None:
        resolved_code = db.query(BuyerProfile.referral_reference_id).filter(
            BuyerProfile.id == resolved_sponsor_buyer_id
        ).scalar()
    elif resolved_agent_id is not None:
        partner = db.query(ChannelPartner).filter(ChannelPartner.id == resolved_agent_id).first()
        if not partner or not partner.is_active or partner.verification_status != "VERIFIED":
            raise AppException("Referral channel partner is not active and verified", status_code=400, error_code="INVALID_REFERRAL")
        leader_user = db.query(User).filter(User.id == partner.user_id).first()
        if not leader_user or not leader_user.is_active or not leader_user.is_verified:
            raise AppException("Referral Leader account is not activated", status_code=400, error_code="INVALID_REFERRAL")
        resolved_code = partner.referral_reference_id
    elif resolved_code and resolved_sponsor_user_id is None:
        raise AppException("Referral reference ID was not found", status_code=404, error_code="REFERRAL_NOT_FOUND")

    return resolved_agent_id, resolved_sponsor_buyer_id, resolved_sponsor_user_id, resolved_code


def choose_sponsor_placement(
    db: Session,
    *,
    sponsor_buyer_id: Optional[UUID],
    requested_side: Optional[str],
    exclude_buyer_id: Optional[UUID] = None,
) -> Optional[str]:
    """Choose a free direct slot or reject duplicate/circular sponsor placement."""
    if sponsor_buyer_id is None:
        return requested_side
    if exclude_buyer_id and sponsor_buyer_id == exclude_buyer_id:
        raise AppException("A member cannot sponsor itself", status_code=400, error_code="INVALID_REFERRAL")
    current = db.query(BuyerProfile).filter(BuyerProfile.id == sponsor_buyer_id).first()
    if not current:
        raise AppException("Sponsor member was not found", status_code=404, error_code="INVALID_REFERRAL")
    # Walk ancestors to prevent a cycle if a caller attempts to move an existing profile.
    ancestor_id = current.sponsor_buyer_id
    visited = {current.id}
    while ancestor_id:
        if ancestor_id in visited or ancestor_id == exclude_buyer_id:
            raise AppException("Referral placement would create a circular relationship", status_code=400, error_code="INVALID_REFERRAL")
        visited.add(ancestor_id)
        ancestor_id = db.query(BuyerProfile.sponsor_buyer_id).filter(BuyerProfile.id == ancestor_id).scalar()
    occupied = {
        side for (side,) in db.query(BuyerProfile.placement_side).filter(
            BuyerProfile.sponsor_buyer_id == sponsor_buyer_id,
            BuyerProfile.id != exclude_buyer_id if exclude_buyer_id else True,
        ).all()
    }
    side = requested_side.upper() if requested_side else next((s for s in ("LEFT", "RIGHT") if s not in occupied), None)
    if side not in {"LEFT", "RIGHT"}:
        raise AppException("Both direct referral positions are already occupied", status_code=409, error_code="REFERRAL_POSITION_FULL")
    if side in occupied:
        raise AppException("That sponsor placement position is already occupied", status_code=409, error_code="DUPLICATE_REFERRAL_PLACEMENT")
    return side


def _booking_stage_label(db: Session, booking: PlotBooking) -> str:
    milestones = (
        db.query(BookingMilestone)
        .filter(BookingMilestone.booking_id == booking.id)
        .order_by(BookingMilestone.stage_order.asc())
        .all()
    )
    if milestones:
        pending = next((m for m in milestones if m.status != "COMPLETED" and m.status != "PAID"), None)
        if pending:
            return pending.milestone_name
        return milestones[-1].milestone_name
    return booking.booking_status.replace("_", " ").title()


def derive_effective_profile_status(buyer: BuyerProfile, bookings: List[PlotBooking]) -> str:
    """Keep profile_status authoritative while reflecting completed/booked lifecycle states."""
    raw = (buyer.profile_status or "").upper()
    if raw in VALID_PROFILE_STATUSES:
        # Promote cleanly if bookings have progressed beyond initial status
        if any(b.booking_status == "REGISTERED" for b in bookings) and raw in {"PENDING", "KYC_VERIFIED", "ACTIVE", "BOOKED"}:
            return "COMPLETED"
        if any(b.booking_status in {"BLOCKED", "BOOKED", "AGREEMENT_SIGNED"} for b in bookings) and raw in {"PENDING", "KYC_VERIFIED", "ACTIVE"}:
            return "BOOKED"
        return raw
    if buyer.kyc_status == "VERIFIED":
        return "KYC_VERIFIED"
    return "PENDING"


def build_buyer_adjacency(
    db: Session,
    *,
    assigned_agent_id: Optional[UUID] = None,
) -> Tuple[Dict[UUID, BuyerProfile], Dict[UUID, Tuple[List[BuyerProfile], List[BuyerProfile]]], Dict[UUID, List[BuyerProfile]]]:
    """Load all buyer profiles once cleanly to prevent N+1 tree queries."""
    query = db.query(BuyerProfile)
    if assigned_agent_id is not None:
        query = query.filter(BuyerProfile.assigned_agent_id == assigned_agent_id)
    buyers = query.order_by(BuyerProfile.created_at.asc()).all()
    by_id: Dict[UUID, BuyerProfile] = {b.id: b for b in buyers}
    by_sponsor_buyer: Dict[UUID, Tuple[List[BuyerProfile], List[BuyerProfile]]] = {}
    by_agent: Dict[UUID, List[BuyerProfile]] = {}

    for b in buyers:
        if b.assigned_agent_id:
            by_agent.setdefault(b.assigned_agent_id, []).append(b)
        if b.sponsor_buyer_id and b.sponsor_buyer_id != b.id and b.sponsor_buyer_id in by_id:
            left_list, right_list = by_sponsor_buyer.setdefault(b.sponsor_buyer_id, ([], []))
            side = (b.placement_side or "").upper()
            if side == "RIGHT":
                right_list.append(b)
            elif side == "LEFT":
                left_list.append(b)
            else:
                if len(left_list) <= len(right_list):
                    left_list.append(b)
                else:
                    right_list.append(b)
    return by_id, by_sponsor_buyer, by_agent


def count_subtree_buyers(
    buyer_id: Optional[UUID],
    by_sponsor_buyer: Dict[UUID, Tuple[List[BuyerProfile], List[BuyerProfile]]],
    visited: Optional[set] = None,
) -> int:
    if not buyer_id:
        return 0
    if visited is None:
        visited = set()
    if buyer_id in visited:
        return 0
    visited.add(buyer_id)
    left_children, right_children = by_sponsor_buyer.get(buyer_id, ([], []))
    total = 0
    for child in [*left_children, *right_children]:
        if child.id not in visited:
            total += 1 + count_subtree_buyers(child.id, by_sponsor_buyer, visited)
    return total


def serialize_customer_detail(
    db: Session,
    buyer: BuyerProfile,
    adjacency: Optional[Tuple[Dict[UUID, BuyerProfile], Dict[UUID, Tuple[List[BuyerProfile], List[BuyerProfile]]], Dict[UUID, List[BuyerProfile]]]] = None,
) -> CustomerDetailResponse:
    if adjacency is None:
        adjacency = build_buyer_adjacency(db)
    by_id, by_sponsor_buyer, _ = adjacency

    bookings = (
        db.query(PlotBooking)
        .filter(
            PlotBooking.buyer_id == buyer.id,
            PlotBooking.booking_status != "CANCELLED",
        )
        .order_by(PlotBooking.booking_date.desc())
        .all()
    )

    plot_summaries: List[CustomerPlotSummary] = []
    total_invested = Decimal("0.00")
    for b in bookings:
        total_invested += Decimal(str(b.total_paid_amount or 0))
        plot = b.plot
        stage_lbl = _booking_stage_label(db, b)
        plot_summaries.append(
            CustomerPlotSummary(
                booking_id=b.id,
                booking_number=b.booking_number,
                booking_status=b.booking_status,
                plot_id=b.plot_id,
                plot_number=plot.plot_number if plot else "Plot",
                layout_name=plot.layout_name if plot else "Sri Ram City Layout",
                area_sqft=Decimal(str(plot.area_sqft if plot else 0)),
                agreed_total_price=Decimal(str(b.agreed_total_price or 0)),
                total_paid_amount=Decimal(str(b.total_paid_amount or 0)),
                pending_balance=Decimal(str(b.pending_balance or 0)),
                current_stage=stage_lbl,
            )
        )

    # Single-level direct sale brokerage ONLY if user is a verified ChannelPartner
    total_commission = Decimal("0.00")
    if buyer.user_id:
        cp = db.query(ChannelPartner).filter(ChannelPartner.user_id == buyer.user_id).first()
        if cp:
            brokerages = (
                db.query(BrokerageRecord)
                .filter(
                    BrokerageRecord.channel_partner_id == cp.id,
                    BrokerageRecord.status.in_(["CALCULATED", "APPROVED", "PAID"]),
                )
                .all()
            )
            total_commission = sum((Decimal(str(br.net_payable or 0)) for br in brokerages), Decimal("0.00"))

    agent_name = None
    agent_code = None
    if buyer.assigned_agent_id:
        agent = db.query(ChannelPartner).filter(ChannelPartner.id == buyer.assigned_agent_id).first()
        if agent:
            agent_code = agent.partner_code
            agent_user = db.query(User).filter(User.id == agent.user_id).first()
            agent_name = agent_user.full_name if agent_user else agent.agency_name or agent.partner_code

    sponsor_name = None
    if buyer.sponsor_buyer_id and buyer.sponsor_buyer_id in by_id:
        sponsor_name = by_id[buyer.sponsor_buyer_id].full_name
    elif buyer.sponsor_user_id:
        su = db.query(User).filter(User.id == buyer.sponsor_user_id).first()
        if su:
            sponsor_name = su.full_name
    elif agent_name:
        sponsor_name = agent_name

    left_children, right_children = by_sponsor_buyer.get(buyer.id, ([], []))
    left_count = sum(1 + count_subtree_buyers(c.id, by_sponsor_buyer, {buyer.id}) for c in left_children)
    right_count = sum(1 + count_subtree_buyers(c.id, by_sponsor_buyer, {buyer.id}) for c in right_children)

    effective_status = derive_effective_profile_status(buyer, bookings)
    allocated_plot_label = (
        f"{plot_summaries[0].plot_number} • {plot_summaries[0].layout_name}"
        if plot_summaries
        else None
    )
    allocated_stage = (
        plot_summaries[0].current_stage
        if plot_summaries
        else ("KYC Verified" if effective_status in {"KYC_VERIFIED", "ACTIVE"} else "Onboarding")
    )

    return CustomerDetailResponse(
        id=buyer.id,
        user_id=buyer.user_id,
        buyer_code=buyer.buyer_code,
        referral_reference_id=buyer.referral_reference_id,
        full_name=buyer.full_name,
        father_or_spouse_name=buyer.father_or_spouse_name,
        dob=buyer.dob,
        occupation=buyer.occupation,
        mobile_number=buyer.mobile_number,
        email=buyer.email,
        address=buyer.address,
        city=buyer.city,
        taluk=buyer.taluk,
        district=buyer.district,
        state=buyer.state,
        pincode=buyer.pincode,
        aadhaar_number=mask_aadhaar(buyer.aadhaar_number),
        pan_number=buyer.pan_number,
        bank_name=buyer.bank_name,
        bank_account_number=buyer.bank_account_number,
        bank_ifsc=buyer.bank_ifsc,
        bank_branch=buyer.bank_branch,
        nominee_name=buyer.nominee_name,
        nominee_relationship=buyer.nominee_relationship,
        kyc_status=buyer.kyc_status,
        profile_status=effective_status,
        kyc_notes=buyer.kyc_notes,
        joined_date=buyer.created_at,
        created_at=buyer.created_at,
        assigned_agent_id=buyer.assigned_agent_id,
        assigned_staff_id=buyer.assigned_staff_id,
        assigned_agent_name=agent_name,
        assigned_agent_code=agent_code,
        sponsor_buyer_id=buyer.sponsor_buyer_id,
        sponsor_user_id=buyer.sponsor_user_id,
        sponsor_code=buyer.sponsor_code or agent_code,
        sponsor_name=sponsor_name,
        placement_side=buyer.placement_side,
        tree_stage=buyer.tree_stage or 1,
        allocated_plots_count=len(plot_summaries),
        allocated_plot_label=allocated_plot_label,
        allocated_stage=allocated_stage,
        total_invested=total_invested,
        total_commission=total_commission,
        left_branch_count=left_count,
        right_branch_count=right_count,
        plots=plot_summaries,
    )


def redact_customer_kyc_for_operations(detail: CustomerDetailResponse) -> CustomerDetailResponse:
    """Remove high-risk KYC and banking fields from staff/leader operational views."""
    return detail.model_copy(update={
        "father_or_spouse_name": "REDACTED",
        "dob": None,
        "aadhaar_number": "REDACTED",
        "pan_number": None,
        "bank_name": None,
        "bank_account_number": None,
        "bank_ifsc": None,
        "bank_branch": None,
        "nominee_name": None,
        "nominee_relationship": None,
        "kyc_notes": None,
    })


def restrict_member_hierarchy(detail: CustomerDetailResponse) -> CustomerDetailResponse:
    """Members can view their own account, not sponsor-tree or other-member counts."""
    return detail.model_copy(update={"left_branch_count": 0, "right_branch_count": 0})


def apply_customer_status_update(
    db: Session,
    buyer: BuyerProfile,
    *,
    profile_status: str,
    actor: User,
    kyc_notes: Optional[str] = None,
) -> BuyerProfile:
    normalized = profile_status.strip().upper()
    if normalized not in VALID_PROFILE_STATUSES:
        raise AppException(
            f"Invalid profile_status '{profile_status}'. Must be one of: {', '.join(sorted(VALID_PROFILE_STATUSES))}",
            status_code=400,
            error_code="INVALID_PROFILE_STATUS",
        )

    old_profile_status = buyer.profile_status
    old_kyc_status = buyer.kyc_status

    buyer.profile_status = normalized
    if normalized in {"KYC_VERIFIED", "ACTIVE", "BOOKED", "COMPLETED"}:
        if buyer.kyc_status in {"PENDING", "UNDER_REVIEW"}:
            buyer.kyc_status = "VERIFIED"
            buyer.verified_by = actor.id
            buyer.verified_at = datetime.now(timezone.utc)
    elif normalized == "PENDING" and buyer.kyc_status == "VERIFIED":
        buyer.kyc_status = "PENDING"
        buyer.verified_by = None
        buyer.verified_at = None

    if kyc_notes is not None:
        buyer.kyc_notes = kyc_notes

    log_audit_event(
        db,
        user_id=actor.id,
        action="STATUS_UPDATE",
        entity_name="buyer_profiles",
        entity_id=buyer.id,
        old_values={"profile_status": old_profile_status, "kyc_status": old_kyc_status},
        new_values={"profile_status": buyer.profile_status, "kyc_status": buyer.kyc_status},
    )
    db.commit()
    db.refresh(buyer)
    return buyer


def find_buyer_by_identifier(db: Session, identifier: str) -> BuyerProfile:
    cleaned = identifier.strip()
    buyer = None
    try:
        uid = UUID(cleaned)
        buyer = (
            db.query(BuyerProfile)
            .filter(or_(BuyerProfile.id == uid, BuyerProfile.user_id == uid))
            .first()
        )
    except ValueError:
        buyer = (
            db.query(BuyerProfile)
            .filter(
                or_(
                    BuyerProfile.buyer_code == cleaned,
                    BuyerProfile.mobile_number == cleaned,
                )
            )
            .first()
        )

    if not buyer:
        raise NotFoundException(f"Customer profile '{identifier}' not found")
    return buyer


def build_buyer_tree_node(
    db: Session,
    buyer: BuyerProfile,
    *,
    current_depth: int,
    max_depth: int,
    adjacency: Tuple[Dict[UUID, BuyerProfile], Dict[UUID, Tuple[List[BuyerProfile], List[BuyerProfile]]], Dict[UUID, List[BuyerProfile]]],
    visited: Optional[set] = None,
) -> Dict[str, Any]:
    if visited is None:
        visited = set()
    if buyer.id in visited:
        return {}
    visited.add(buyer.id)

    by_id, by_sponsor_buyer, _ = adjacency
    detail = serialize_customer_detail(db, buyer, adjacency=adjacency)
    left_children, right_children = by_sponsor_buyer.get(buyer.id, ([], []))

    ordered_direct: List[BuyerProfile] = []
    # Interleave left/right cleanly for visual display
    for i in range(max(len(left_children), len(right_children))):
        if i < len(left_children):
            ordered_direct.append(left_children[i])
        if i < len(right_children):
            ordered_direct.append(right_children[i])

    # Pair children into left / right slots without hiding >2 direct children in `children`
    primary_left = left_children[0] if left_children else None
    primary_right = right_children[0] if right_children else None
    if not primary_right and len(left_children) > 1:
        primary_right = left_children[1]
    if not primary_left and len(right_children) > 1:
        primary_left = right_children[1]

    left_count = (
        count_subtree_buyers(primary_left.id, by_sponsor_buyer, visited.copy()) + 1
        if primary_left
        else 0
    )
    right_count = (
        count_subtree_buyers(primary_right.id, by_sponsor_buyer, visited.copy()) + 1
        if primary_right
        else 0
    )
    # Also include overflow direct subtrees in left/right counts accurately
    if len(ordered_direct) > 2:
        total_desc = count_subtree_buyers(buyer.id, by_sponsor_buyer, set())
    else:
        total_desc = left_count + right_count

    node: Dict[str, Any] = {
        "id": str(buyer.user_id or buyer.id),
        "buyer_id": str(buyer.id),
        "member_id": buyer.buyer_code,
        "name": buyer.full_name,
        "full_name": buyer.full_name,
        "phone": buyer.mobile_number,
        "email": buyer.email,
        "stage": buyer.tree_stage or 1,
        "tier": detail.allocated_plot_label or "Direct Buyer",
        "plan_name": detail.allocated_stage or "Buyer Onboarding",
        "status": detail.profile_status,
        "profile_status": detail.profile_status,
        "kyc_status": detail.kyc_status,
        "node_type": "BUYER",
        "placement_side": buyer.placement_side or "LEFT",
        "sponsor_id": str(buyer.sponsor_user_id or buyer.sponsor_buyer_id) if (buyer.sponsor_user_id or buyer.sponsor_buyer_id) else None,
        "sponsor_name": detail.sponsor_name or detail.assigned_agent_name or "Sri Ram City Head Office",
        "assigned_agent_name": detail.assigned_agent_name,
        "allocated_plot": detail.allocated_plot_label,
        "allocated_stage": detail.allocated_stage,
        "total_investment": float(detail.total_invested),
        "created_at": buyer.created_at.strftime("%Y-%m-%d") if buyer.created_at else None,
        "left_count": left_count,
        "right_count": right_count,
        "total_downline": total_desc,
        "total_direct": len(ordered_direct),
        "has_children": len(ordered_direct) > 0,
        "left": None,
        "right": None,
        "children": [],
    }

    if current_depth < max_depth:
        if primary_left:
            node["left"] = build_buyer_tree_node(
                db,
                primary_left,
                current_depth=current_depth + 1,
                max_depth=max_depth,
                adjacency=adjacency,
                visited=visited.copy(),
            )
        if primary_right:
            node["right"] = build_buyer_tree_node(
                db,
                primary_right,
                current_depth=current_depth + 1,
                max_depth=max_depth,
                adjacency=adjacency,
                visited=visited.copy(),
            )
        node["children"] = [
            build_buyer_tree_node(
                db,
                c,
                current_depth=current_depth + 1,
                max_depth=max_depth,
                adjacency=adjacency,
                visited=visited.copy(),
            )
            for c in ordered_direct
        ]
    else:
        node["left"] = (
            {
                "id": str(primary_left.user_id or primary_left.id),
                "buyer_id": str(primary_left.id),
                "member_id": primary_left.buyer_code,
                "name": primary_left.full_name,
                "has_children": True,
            }
            if primary_left
            else None
        )
        node["right"] = (
            {
                "id": str(primary_right.user_id or primary_right.id),
                "buyer_id": str(primary_right.id),
                "member_id": primary_right.buyer_code,
                "name": primary_right.full_name,
                "has_children": True,
            }
            if primary_right
            else None
        )

    return node


def build_agent_tree_node(
    db: Session,
    partner: ChannelPartner,
    *,
    current_depth: int,
    max_depth: int,
    adjacency: Tuple[Dict[UUID, BuyerProfile], Dict[UUID, Tuple[List[BuyerProfile], List[BuyerProfile]]], Dict[UUID, List[BuyerProfile]]],
) -> Dict[str, Any]:
    _, by_sponsor_buyer, by_agent = adjacency
    partner_user = db.query(User).filter(User.id == partner.user_id).first()
    # Top-level buyers directly referred/assigned to this agent without another buyer sponsor under the same agent
    assigned_buyers = [
        b for b in by_agent.get(partner.id, [])
        if not b.sponsor_buyer_id
    ]
    left_buyers = [b for idx, b in enumerate(assigned_buyers) if (b.placement_side or "").upper() == "LEFT" or ((b.placement_side or "").upper() not in {"LEFT", "RIGHT"} and idx % 2 == 0)]
    right_buyers = [b for b in assigned_buyers if b not in left_buyers]

    primary_left = left_buyers[0] if left_buyers else None
    primary_right = right_buyers[0] if right_buyers else (left_buyers[1] if len(left_buyers) > 1 else None)

    left_count = sum(1 + count_subtree_buyers(b.id, by_sponsor_buyer, set()) for b in left_buyers)
    right_count = sum(1 + count_subtree_buyers(b.id, by_sponsor_buyer, set()) for b in right_buyers)

    node: Dict[str, Any] = {
        "id": str(partner.user_id),
        "buyer_id": None,
        "member_id": partner.partner_code,
        "name": partner_user.full_name if partner_user else (partner.agency_name or partner.partner_code),
        "full_name": partner_user.full_name if partner_user else (partner.agency_name or partner.partner_code),
        "phone": partner_user.phone if partner_user else None,
        "email": partner_user.email if partner_user else None,
        "stage": 1,
        "tier": f"RERA Partner ({partner.default_brokerage_rate}%)",
        "plan_name": partner.agency_name or "TNRERA Channel Partner",
        "status": "ACTIVE" if partner.verification_status == "VERIFIED" else partner.verification_status,
        "profile_status": "ACTIVE" if partner.verification_status == "VERIFIED" else partner.verification_status,
        "kyc_status": partner.verification_status,
        "node_type": "RERA_AGENT",
        "placement_side": "LEFT",
        "sponsor_id": None,
        "sponsor_name": "Sri Ram City Head Office",
        "assigned_agent_name": partner.agency_name,
        "allocated_plot": None,
        "allocated_stage": f"RERA {partner.rera_registration_number}",
        "total_investment": float(
            sum(
                (
                    Decimal(str(br.net_payable or 0))
                    for br in partner.brokerage_records
                ),
                Decimal("0.00"),
            )
        ),
        "created_at": partner.created_at.strftime("%Y-%m-%d") if partner.created_at else None,
        "left_count": left_count,
        "right_count": right_count,
        "total_downline": left_count + right_count,
        "total_direct": len(assigned_buyers),
        "has_children": len(assigned_buyers) > 0,
        "left": None,
        "right": None,
        "children": [],
    }

    if current_depth < max_depth:
        if primary_left:
            node["left"] = build_buyer_tree_node(
                db, primary_left, current_depth=current_depth + 1, max_depth=max_depth, adjacency=adjacency
            )
        if primary_right:
            node["right"] = build_buyer_tree_node(
                db, primary_right, current_depth=current_depth + 1, max_depth=max_depth, adjacency=adjacency
            )
        node["children"] = [
            build_buyer_tree_node(
                db, b, current_depth=current_depth + 1, max_depth=max_depth, adjacency=adjacency
            )
            for b in assigned_buyers
        ]
    return node


def build_company_root_tree(db: Session, *, max_depth: int = 4) -> Dict[str, Any]:
    """Build top-level company hierarchy showcasing verified RERA agents and sponsor buyer subtrees."""
    adjacency = build_buyer_adjacency(db)
    by_id, by_sponsor_buyer, _ = adjacency

    partners = db.query(ChannelPartner).order_by(ChannelPartner.created_at.asc()).all()
    root_buyers = [
        b for b in by_id.values()
        if not b.sponsor_buyer_id and not b.assigned_agent_id
    ]

    top_children: List[Dict[str, Any]] = []
    for p in partners:
        top_children.append(
            build_agent_tree_node(db, p, current_depth=2, max_depth=max_depth, adjacency=adjacency)
        )
    for b in root_buyers:
        top_children.append(
            build_buyer_tree_node(db, b, current_depth=2, max_depth=max_depth, adjacency=adjacency)
        )

    # If there is a single buyer with a subtree and no separate partners, focus nicely with Company apex
    left_child = top_children[0] if len(top_children) >= 1 else None
    right_child = top_children[1] if len(top_children) >= 2 else None
    left_count = (left_child.get("total_downline", 0) + 1) if left_child else 0
    right_count = (right_child.get("total_downline", 0) + 1) if right_child else 0

    return {
        "id": "SRC-APEX",
        "buyer_id": None,
        "member_id": "SRC-HEAD-OFFICE",
        "name": "Sri Ram City Head Office",
        "full_name": "Sri Ram City Home Developers (RERA Apex)",
        "phone": "+91 98422 45678",
        "email": "info@sriramcity.com",
        "stage": 1,
        "tier": "Head Office",
        "plan_name": "Master RERA & Channel Hierarchy",
        "status": "ACTIVE",
        "profile_status": "ACTIVE",
        "kyc_status": "VERIFIED",
        "node_type": "COMPANY",
        "placement_side": None,
        "sponsor_id": None,
        "sponsor_name": "Corporate Directorate",
        "assigned_agent_name": "All TNRERA Partners",
        "allocated_plot": None,
        "allocated_stage": "DTCP / TNRERA Master",
        "total_investment": float(sum(c.get("total_investment", 0.0) for c in top_children)),
        "created_at": "2012-03-07",
        "left_count": left_count,
        "right_count": right_count,
        "total_downline": len(by_id) + len(partners),
        "total_direct": len(top_children),
        "has_children": len(top_children) > 0,
        "left": left_child,
        "right": right_child,
        "children": top_children,
    }
