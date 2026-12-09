"""Compliant Visual Sponsor & Channel Partner Tree endpoints (/api/v1/referrals/* and /api/v1/network/*).

Provides parent-child hierarchy exploration (`tree`, `admin/tree`, `member-detail/{id}`, `sponsor-check/{code}`)
strictly for visual network tracking. All monetary compensation remains single-level brokerage on verified
direct plot sales (`ChannelPartner` / `BrokerageRecord`).
"""
from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_active_user, get_user_roles, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import ForbiddenException, NotFoundException
from backend.app.core.roles import ADMIN_ROLES, BACKOFFICE_ROLES, CUSTOMER, DIRECTOR, MEMBER, RERA_AGENT, STAFF_ROLES
from backend.app.models.auth import User
from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.membership import BuyerProfile
from backend.app.models.registration import RegistrationApprovalHistory
from backend.app.schemas.base import APIResponse
from backend.app.services.customer_hierarchy_service import (
    build_agent_tree_node,
    build_buyer_adjacency,
    build_buyer_tree_node,
    build_company_root_tree,
    redact_customer_kyc_for_operations,
    serialize_customer_detail,
)

router = APIRouter()


def _network_buyer_summary(db: Session, buyer: BuyerProfile) -> dict:
    linked_user = db.query(User).filter(User.id == buyer.user_id).first() if buyer.user_id else None
    partner = db.query(ChannelPartner).filter(ChannelPartner.id == buyer.assigned_agent_id).first() if buyer.assigned_agent_id else None
    if buyer.kyc_status == "REJECTED" or buyer.leader_review_status == "REJECTED":
        status = "REJECTED"
    elif buyer.kyc_status == "VERIFIED" and linked_user and linked_user.is_active and linked_user.is_verified:
        status = "APPROVED"
    else:
        status = "PENDING"
    return {
        "id": str(buyer.id), "member_id": buyer.buyer_code,
        "reference_id": buyer.referral_reference_id,
        "name": buyer.full_name, "status": status,
        "leader_review_status": buyer.leader_review_status,
        "kyc_status": buyer.kyc_status,
        "is_active": bool(linked_user and linked_user.is_active),
        "leader_id": partner.partner_code if partner else None,
        "leader_reference_id": partner.referral_reference_id if partner else None,
        "parent_id": str(buyer.sponsor_buyer_id) if buyer.sponsor_buyer_id else (str(buyer.assigned_agent_id) if buyer.assigned_agent_id else None),
        "has_children": db.query(BuyerProfile.id).filter(BuyerProfile.sponsor_buyer_id == buyer.id).first() is not None,
        "created_at": buyer.created_at.isoformat() if buyer.created_at else None,
    }


def _network_leader_summary(db: Session, partner: ChannelPartner) -> dict:
    leader_user = partner.user
    is_active = bool(partner.is_active and leader_user and leader_user.is_active)
    return {
        "id": str(partner.id), "leader_id": partner.partner_code,
        "reference_id": partner.referral_reference_id,
        "name": leader_user.full_name if leader_user else partner.agency_name,
        "status": ("REJECTED" if partner.verification_status == "REJECTED" else
                   "SUSPENDED" if partner.verification_status == "SUSPENDED" else
                   "APPROVED" if is_active and partner.verification_status == "VERIFIED" else "PENDING"),
        "verification_status": partner.verification_status,
        "is_active": is_active,
        "has_children": db.query(BuyerProfile.id).filter(BuyerProfile.assigned_agent_id == partner.id,
            BuyerProfile.sponsor_buyer_id.is_(None)).first() is not None,
        "created_at": partner.created_at.isoformat() if partner.created_at else None,
    }


@router.get("/network")
def get_scoped_network(
    search: Optional[str] = Query(None, max_length=100),
    leader_id: Optional[str] = Query(None, max_length=100),
    member_id: Optional[str] = Query(None, max_length=100),
    reference_id: Optional[str] = Query(None, max_length=100),
    status: Optional[str] = Query(None, max_length=30),
    parent_id: Optional[str] = Query(None, max_length=100),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Paginated, relationship-backed network summaries with role-specific visibility."""
    roles = get_user_roles(current_user)
    is_admin = bool(roles.intersection(set(ADMIN_ROLES)))
    is_leader = bool(roles.intersection({RERA_AGENT, "LEADER"}))
    is_member = bool(roles.intersection({MEMBER, CUSTOMER}))
    normalized_status = status.upper() if status else None
    allowed_statuses = {"PENDING", "APPROVED", "REJECTED", "VERIFIED", "SUSPENDED"}
    if normalized_status and normalized_status not in allowed_statuses:
        raise ForbiddenException("Unsupported network status filter")

    # Members can inspect only their own node, sponsor summary, and direct referral summaries.
    if is_member and not is_admin and not is_leader:
        buyer = db.query(BuyerProfile).filter(BuyerProfile.user_id == current_user.id).first()
        if not buyer:
            return APIResponse(success=True, data={"scope": "MEMBER", "self": None, "sponsor": None, "direct_referrals": [], "total": 0})
        parent = None
        if buyer.sponsor_buyer_id:
            sponsor_buyer = db.query(BuyerProfile).filter(BuyerProfile.id == buyer.sponsor_buyer_id).first()
            parent = _network_buyer_summary(db, sponsor_buyer) if sponsor_buyer else None
        elif buyer.assigned_agent_id:
            sponsor_partner = db.query(ChannelPartner).filter(ChannelPartner.id == buyer.assigned_agent_id).first()
            parent = _network_leader_summary(db, sponsor_partner) if sponsor_partner else None
        elif buyer.sponsor_user_id:
            sponsor_partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == buyer.sponsor_user_id).first()
            parent = _network_leader_summary(db, sponsor_partner) if sponsor_partner else {"id": str(buyer.sponsor_user_id), "name": "Sponsor", "status": "PENDING"}
        direct_query = db.query(BuyerProfile).filter(BuyerProfile.sponsor_buyer_id == buyer.id)
        total = direct_query.count()
        children = direct_query.order_by(BuyerProfile.created_at.asc()).offset(skip).limit(limit).all()
        return APIResponse(success=True, data={
            "scope": "MEMBER", "self": _network_buyer_summary(db, buyer), "sponsor": parent,
            "direct_referrals": [_network_buyer_summary(db, child) for child in children],
            "total": total, "skip": skip, "limit": limit,
        })

    if is_leader and not is_admin:
        partner = db.query(ChannelPartner).filter(
            ChannelPartner.user_id == current_user.id,
            ChannelPartner.is_active.is_(True),
            ChannelPartner.verification_status == "VERIFIED",
        ).first()
        if not partner:
            raise ForbiddenException("An active, verified Leader account is required")
        if leader_id or (reference_id and reference_id.startswith("SRC-L-")):
            requested = (leader_id or reference_id or "").strip()
            if requested not in {partner.partner_code, partner.referral_reference_id, str(partner.id)}:
                raise ForbiddenException("Cannot search outside your assigned Leader network")
        query = db.query(BuyerProfile).filter(BuyerProfile.assigned_agent_id == partner.id)
        if parent_id:
            if parent_id.strip() in {str(partner.id), partner.partner_code, partner.referral_reference_id}:
                query = query.filter(BuyerProfile.sponsor_buyer_id.is_(None))
            else:
                root = db.query(BuyerProfile).filter(
                    BuyerProfile.assigned_agent_id == partner.id,
                    or_(BuyerProfile.id == _uuid_or_none(parent_id), BuyerProfile.buyer_code == parent_id,
                        BuyerProfile.referral_reference_id == parent_id),
                ).first()
                if not root:
                    raise NotFoundException("Network parent not found in your assigned network")
                query = query.filter(BuyerProfile.sponsor_buyer_id == root.id)
        elif not (search or member_id or reference_id):
            query = query.filter(BuyerProfile.sponsor_buyer_id.is_(None))
        if member_id:
            query = query.filter(BuyerProfile.buyer_code == member_id.strip())
        if reference_id:
            query = query.filter(BuyerProfile.referral_reference_id == reference_id.strip())
        if search:
            pattern = f"%{search.strip()}%"
            query = query.filter(or_(BuyerProfile.buyer_code.ilike(pattern), BuyerProfile.referral_reference_id.ilike(pattern), BuyerProfile.full_name.ilike(pattern)))
        if normalized_status:
            if normalized_status == "REJECTED": query = query.filter(or_(BuyerProfile.kyc_status == "REJECTED", BuyerProfile.leader_review_status == "REJECTED"))
            elif normalized_status == "APPROVED": query = query.filter(BuyerProfile.kyc_status == "VERIFIED", BuyerProfile.leader_review_status == "APPROVED")
            elif normalized_status == "PENDING": query = query.filter(or_(BuyerProfile.kyc_status.in_(["PENDING", "UNDER_REVIEW"]), BuyerProfile.leader_review_status == "PENDING"))
            else: query = query.filter(BuyerProfile.profile_status == normalized_status)
        total = query.count()
        rows = query.order_by(BuyerProfile.created_at.asc()).offset(skip).limit(limit).all()
        return APIResponse(success=True, data={"scope": "LEADER", "leader": _network_leader_summary(db, partner), "items": [_network_buyer_summary(db, row) for row in rows], "total": total, "skip": skip, "limit": limit})

    if not is_admin:
        raise ForbiddenException("Network access is not available for this role")

    query = db.query(BuyerProfile)
    if leader_id:
        leader = db.query(ChannelPartner).filter(or_(ChannelPartner.partner_code == leader_id.strip(),
            ChannelPartner.referral_reference_id == leader_id.strip(), ChannelPartner.id == _uuid_or_none(leader_id))).first()
        if not leader: raise NotFoundException("Leader not found")
        query = query.filter(BuyerProfile.assigned_agent_id == leader.id)
    if member_id: query = query.filter(BuyerProfile.buyer_code == member_id.strip())
    if reference_id: query = query.filter(BuyerProfile.referral_reference_id == reference_id.strip())
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(or_(BuyerProfile.buyer_code.ilike(pattern), BuyerProfile.referral_reference_id.ilike(pattern), BuyerProfile.full_name.ilike(pattern)))
    if parent_id:
        parent_uuid = _uuid_or_none(parent_id)
        root_buyer = db.query(BuyerProfile).filter(or_(BuyerProfile.id == parent_uuid,
            BuyerProfile.buyer_code == parent_id, BuyerProfile.referral_reference_id == parent_id)).first()
        root_leader = db.query(ChannelPartner).filter(or_(ChannelPartner.id == parent_uuid,
            ChannelPartner.partner_code == parent_id, ChannelPartner.referral_reference_id == parent_id)).first()
        if root_buyer: query = query.filter(BuyerProfile.sponsor_buyer_id == root_buyer.id)
        elif root_leader: query = query.filter(BuyerProfile.assigned_agent_id == root_leader.id, BuyerProfile.sponsor_buyer_id.is_(None))
        else: raise NotFoundException("Network parent not found")
    elif not (search or member_id or reference_id):
        query = query.filter(BuyerProfile.sponsor_buyer_id.is_(None), BuyerProfile.assigned_agent_id.is_(None))
    if normalized_status:
        if normalized_status == "REJECTED": query = query.filter(or_(BuyerProfile.kyc_status == "REJECTED", BuyerProfile.leader_review_status == "REJECTED"))
        elif normalized_status == "APPROVED": query = query.filter(BuyerProfile.kyc_status == "VERIFIED", BuyerProfile.leader_review_status == "APPROVED")
        elif normalized_status == "PENDING": query = query.filter(or_(BuyerProfile.kyc_status.in_(["PENDING", "UNDER_REVIEW"]), BuyerProfile.leader_review_status == "PENDING"))
        else: query = query.filter(BuyerProfile.profile_status == normalized_status)
    total = query.count()
    rows = query.order_by(BuyerProfile.created_at.asc()).offset(skip).limit(limit).all()
    leaders = []
    if not (search or member_id or reference_id or parent_id):
        pquery = db.query(ChannelPartner)
        if leader_id: pquery = pquery.filter(or_(ChannelPartner.partner_code == leader_id.strip(), ChannelPartner.referral_reference_id == leader_id.strip()))
        leaders = [_network_leader_summary(db, p) for p in pquery.order_by(ChannelPartner.created_at.asc()).offset(skip).limit(limit).all()]
    return APIResponse(success=True, data={"scope": "ADMIN", "leaders": leaders, "items": [_network_buyer_summary(db, row) for row in rows], "total": total, "skip": skip, "limit": limit})


def _uuid_or_none(value: Optional[str]):
    if not value: return None
    try: return UUID(value)
    except (ValueError, TypeError): return None


@router.get("/network/{identifier}/history")
def get_network_approval_history(
    identifier: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    roles = get_user_roles(current_user)
    is_admin = bool(roles.intersection(set(ADMIN_ROLES)))
    buyer = db.query(BuyerProfile).filter(or_(BuyerProfile.id == _uuid_or_none(identifier),
        BuyerProfile.buyer_code == identifier, BuyerProfile.referral_reference_id == identifier)).first()
    partner = db.query(ChannelPartner).filter(or_(ChannelPartner.id == _uuid_or_none(identifier),
        ChannelPartner.partner_code == identifier, ChannelPartner.referral_reference_id == identifier)).first()
    if not buyer and not partner:
        raise NotFoundException("Network member not found")
    allowed = is_admin
    if not allowed and buyer and buyer.user_id == current_user.id:
        allowed = True
    if not allowed and buyer and roles.intersection({RERA_AGENT, "LEADER"}):
        caller_partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id,
            ChannelPartner.is_active.is_(True), ChannelPartner.verification_status == "VERIFIED").first()
        allowed = bool(caller_partner and buyer.assigned_agent_id == caller_partner.id)
    if not allowed and partner and roles.intersection({RERA_AGENT, "LEADER"}):
        allowed = partner.user_id == current_user.id
    if not allowed:
        raise ForbiddenException("Approval history is outside your permitted network")
    subject_type = "MEMBER" if buyer else "LEADER"
    subject_id = str(buyer.id if buyer else partner.id)
    rows = db.query(RegistrationApprovalHistory).filter(
        RegistrationApprovalHistory.subject_type == subject_type,
        RegistrationApprovalHistory.subject_id == subject_id,
    ).order_by(RegistrationApprovalHistory.created_at.asc()).all()
    return APIResponse(success=True, data=[{
        "stage": row.stage, "decision": row.decision, "reason": row.reason,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    } for row in rows])


def _resolve_root_entity(db: Session, query_str: str):
    cleaned = query_str.strip()
    try:
        uid = UUID(cleaned)
        partner = db.query(ChannelPartner).filter(or_(ChannelPartner.id == uid, ChannelPartner.user_id == uid)).first()
        if partner:
            return "partner", partner
        buyer = db.query(BuyerProfile).filter(or_(BuyerProfile.id == uid, BuyerProfile.user_id == uid)).first()
        if buyer:
            return "buyer", buyer
        user = db.query(User).filter(User.id == uid).first()
        if user:
            return "user", user
    except ValueError:
        pass

    partner = (
        db.query(ChannelPartner)
        .filter(
            or_(
                ChannelPartner.referral_reference_id == cleaned,
                ChannelPartner.partner_code == cleaned,
                ChannelPartner.rera_registration_number == cleaned,
                ChannelPartner.agency_name.ilike(f"%{cleaned}%"),
            )
        )
        .first()
    )
    if partner:
        return "partner", partner

    buyer = (
        db.query(BuyerProfile)
        .filter(
            or_(
                BuyerProfile.referral_reference_id == cleaned,
                BuyerProfile.buyer_code == cleaned,
                BuyerProfile.full_name.ilike(f"%{cleaned}%"),
            )
        )
        .first()
    )
    if buyer:
        return "buyer", buyer

    user = (
        db.query(User)
        .filter(or_(User.phone == cleaned, User.full_name.ilike(f"%{cleaned}%")))
        .first()
    )
    if user:
        if user.channel_partner:
            return "partner", user.channel_partner
        if user.buyer_profile:
            return "buyer", user.buyer_profile
        return "user", user

    return None, None


@router.get("/sponsor-check/{code}")
def check_sponsor_or_agent(
    code: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(BACKOFFICE_ROLES + [RERA_AGENT, "LEADER", DIRECTOR])),
):
    """Validate sponsor / channel partner code, phone, member code, or name for tree search or onboarding."""
    roles = get_user_roles(current_user)
    partner = current_user.channel_partner
    if partner and (not partner.is_active or partner.verification_status != "VERIFIED"):
        partner = None
    if roles.intersection({RERA_AGENT, "LEADER"}) and not roles.intersection(set(BACKOFFICE_ROLES)) and not partner:
        raise ForbiddenException("An active, verified channel partner profile is required")
    if not roles.intersection(BACKOFFICE_ROLES) and roles.intersection({RERA_AGENT, "LEADER"}):
        cleaned = code.strip()
        entity = None
        kind = None
        if partner and cleaned in {partner.partner_code, partner.referral_reference_id}:
            kind, entity = "partner", partner
        elif partner:
            buyer = db.query(BuyerProfile).filter(
                or_(BuyerProfile.buyer_code == cleaned, BuyerProfile.referral_reference_id == cleaned),
                BuyerProfile.assigned_agent_id == partner.id,
            ).first()
            if buyer:
                kind, entity = "buyer", buyer
    else:
        cleaned = code.strip()
        entity = db.query(ChannelPartner).filter(or_(
            ChannelPartner.referral_reference_id == cleaned,
            ChannelPartner.partner_code == cleaned,
        )).first()
        kind = "partner" if entity else None
        if not entity:
            entity = db.query(BuyerProfile).filter(or_(
                BuyerProfile.referral_reference_id == cleaned,
                BuyerProfile.buyer_code == cleaned,
            )).first()
            kind = "buyer" if entity else None
    if not entity:
        return APIResponse(
            success=False,
            message="Sponsor or Channel Partner code not found",
            data={"valid": False},
        )

    if kind == "partner":
        return APIResponse(
            success=True,
            message="Valid RERA Channel Partner found",
            data={
                "valid": True,
                "sponsor_id": str(entity.user_id),
                "sponsor_code": entity.referral_reference_id,
                "node_type": "RERA_AGENT",
            },
        )
    if kind == "buyer":
        return APIResponse(
            success=True,
            message="Valid Buyer Sponsor found",
            data={
                "valid": True,
                "sponsor_id": str(entity.user_id or entity.id),
                "sponsor_code": entity.referral_reference_id,
                "node_type": "BUYER",
            },
        )
    return APIResponse(success=False, message="Use a valid server-issued referral reference ID", data={"valid": False})


@router.get("/tree")
def get_my_visual_tree(
    depth: int = Query(4, ge=1, le=7),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Retrieve compliant visual hierarchy tree scoped to the authenticated user."""
    roles = get_user_roles(current_user)
    partner = current_user.channel_partner
    if partner and (not partner.is_active or partner.verification_status != "VERIFIED"):
        partner = None
    adjacency = build_buyer_adjacency(db, assigned_agent_id=partner.id) if partner else build_buyer_adjacency(db)

    if partner:
        tree = build_agent_tree_node(
            db, partner, current_depth=1, max_depth=depth, adjacency=adjacency
        )
    elif current_user.buyer_profile:
        tree = build_buyer_tree_node(
            db, current_user.buyer_profile, current_depth=1, max_depth=depth, adjacency=adjacency
        )
        member_only = bool(roles.intersection({MEMBER, CUSTOMER})) and not roles.intersection(
            set(BACKOFFICE_ROLES + STAFF_ROLES + [RERA_AGENT, "LEADER"])
        )
        if member_only:
            tree.update({
                "left": None, "right": None, "children": [], "has_children": False,
                "left_count": 0, "right_count": 0, "total_downline": 0, "total_direct": 0,
            })
    elif roles.intersection(set(BACKOFFICE_ROLES)):
        tree = build_company_root_tree(db, max_depth=depth)
    else:
        tree = {
            "id": str(current_user.id),
            "buyer_id": None,
            "member_id": "PENDING",
            "name": current_user.full_name,
            "full_name": current_user.full_name,
            "phone": current_user.phone,
            "email": current_user.email,
            "stage": 1,
            "tier": "Direct Buyer",
            "plan_name": "Profile Pending",
            "status": "PENDING",
            "profile_status": "PENDING",
            "kyc_status": "PENDING",
            "node_type": "BUYER",
            "left_count": 0,
            "right_count": 0,
            "total_downline": 0,
            "total_direct": 0,
            "has_children": False,
            "left": None,
            "right": None,
            "children": [],
        }

    return APIResponse(
        success=True,
        message="Visual referral hierarchy loaded",
        data=tree,
    )


@router.get("/admin/tree")
def get_admin_visual_tree(
    root_user_id: Optional[str] = Query(None),
    depth: int = Query(4, ge=1, le=7),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(BACKOFFICE_ROLES + [RERA_AGENT, "DIRECTOR"])),
):
    """Backoffice / RERA Partner: Full visual hierarchy tree starting from company apex or chosen node."""
    roles = get_user_roles(current_user)
    partner = current_user.channel_partner
    adjacency = build_buyer_adjacency(db, assigned_agent_id=partner.id) if partner and RERA_AGENT in roles else build_buyer_adjacency(db)

    if RERA_AGENT in roles and not roles.intersection(set(BACKOFFICE_ROLES)):
        if partner:
            adjacency = build_buyer_adjacency(db, assigned_agent_id=partner.id)
            tree = build_agent_tree_node(
                db, partner, current_depth=1, max_depth=depth, adjacency=adjacency
            )
            return APIResponse(success=True, message="RERA Partner hierarchy loaded", data=tree)
        raise ForbiddenException("An active, verified channel partner profile is required")

    if root_user_id and root_user_id not in {"SRC-APEX", "SRC-HEAD-OFFICE", "ROOT"}:
        kind, entity = _resolve_root_entity(db, root_user_id)
        if kind == "partner":
            if not roles.intersection(set(BACKOFFICE_ROLES)) and (
                entity.user_id != current_user.id or not entity.is_active or entity.verification_status != "VERIFIED"
            ):
                raise ForbiddenException("Cannot view another or inactive partner hierarchy")
            tree = build_agent_tree_node(
                db, entity, current_depth=1, max_depth=depth, adjacency=adjacency
            )
            return APIResponse(success=True, message="Partner hierarchy loaded", data=tree)
        if kind == "buyer":
            tree = build_buyer_tree_node(
                db, entity, current_depth=1, max_depth=depth, adjacency=adjacency
            )
            return APIResponse(success=True, message="Buyer hierarchy loaded", data=tree)

    tree = build_company_root_tree(db, max_depth=depth)
    return APIResponse(
        success=True,
        message="Enterprise visual hierarchy tree loaded",
        data=tree,
    )


@router.get("/member-detail/{identifier}")
def get_tree_member_detail(
    identifier: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Inspect any node in the visual hierarchy tree (Company, RERA Partner, or Buyer Profile)."""
    if identifier in {"SRC-APEX", "SRC-HEAD-OFFICE"}:
        tree = build_company_root_tree(db, max_depth=2)
        return APIResponse(
            success=True,
            message="Corporate root details loaded",
            data={
                "user": {
                    "id": "SRC-APEX",
                    "name": tree["name"],
                    "email": tree["email"],
                    "phone": tree["phone"],
                    "is_active": True,
                    "roles": ["CORPORATE_APEX"],
                    "created_at": tree["created_at"],
                },
                "membership": {
                    "number": tree["member_id"],
                    "plan_code": "RERA_MASTER",
                    "plan_name": tree["plan_name"],
                    "tier": "Head Office",
                    "joining_fee": 0,
                    "land_sqft": 0,
                    "current_stage": 1,
                    "status": "ACTIVE",
                    "profile_status": "ACTIVE",
                },
                "sponsor": None,
                "counts": {
                    "left_count": tree["left_count"],
                    "right_count": tree["right_count"],
                    "total_downline": tree["total_downline"],
                    "direct_count": tree["total_direct"],
                },
                "direct_downlines": [
                    {
                        "id": c["id"],
                        "name": c["name"],
                        "phone": c.get("phone") or "",
                        "member_id": c["member_id"],
                        "side": "LEFT" if idx % 2 == 0 else "RIGHT",
                        "stage": c.get("stage", 1),
                        "status": c.get("profile_status", c.get("status", "ACTIVE")),
                        "created_at": c.get("created_at"),
                    }
                    for idx, c in enumerate(tree.get("children", []))
                ],
            },
        )

    roles = get_user_roles(current_user)
    adjacency = build_buyer_adjacency(db)
    kind, entity = _resolve_root_entity(db, identifier)

    if not entity:
        raise NotFoundException("Tree member or partner not found")

    if not roles.intersection(set(BACKOFFICE_ROLES)):
        if RERA_AGENT in roles and current_user.channel_partner:
            cp = current_user.channel_partner
            allowed = (
                (kind == "partner" and entity.id == cp.id)
                or (kind == "buyer" and entity.assigned_agent_id == cp.id)
            )
            if not allowed:
                raise ForbiddenException("Access restricted to your RERA partner hierarchy")
            adjacency = build_buyer_adjacency(db, assigned_agent_id=cp.id)
        elif kind != "buyer" or entity.user_id != current_user.id:
            raise ForbiddenException("Access restricted to your own profile")

    if kind == "partner":
        partner_node = build_agent_tree_node(db, entity, current_depth=1, max_depth=2, adjacency=adjacency)
        u = db.query(User).filter(User.id == entity.user_id).first()
        return APIResponse(
            success=True,
            message="RERA Partner details loaded",
            data={
                "user": {
                    "id": str(entity.user_id),
                    "name": partner_node["name"],
                    "email": u.email if u else None,
                    "phone": u.phone if u else None,
                    "is_active": entity.is_active,
                    "roles": ["RERA_AGENT"],
                    "created_at": partner_node["created_at"],
                },
                "membership": {
                    "number": entity.partner_code,
                    "plan_code": entity.rera_registration_number,
                    "plan_name": partner_node["plan_name"],
                    "tier": partner_node["tier"],
                    "joining_fee": partner_node["total_investment"],
                    "land_sqft": 0,
                    "current_stage": 1,
                    "status": partner_node["profile_status"],
                    "profile_status": partner_node["profile_status"],
                },
                "sponsor": {
                    "id": "SRC-APEX",
                    "name": "Sri Ram City Head Office",
                    "phone": "+91 98422 45678",
                    "member_id": "SRC-HEAD-OFFICE",
                    "side": "DIRECT",
                },
                "counts": {
                    "left_count": partner_node["left_count"],
                    "right_count": partner_node["right_count"],
                    "total_downline": partner_node["total_downline"],
                    "direct_count": partner_node["total_direct"],
                },
                "direct_downlines": [
                    {
                        "id": c["id"],
                        "name": c["name"],
                        "phone": c.get("phone") or "",
                        "member_id": c["member_id"],
                        "side": c.get("placement_side", "LEFT"),
                        "stage": c.get("stage", 1),
                        "status": c.get("profile_status", "ACTIVE"),
                        "created_at": c.get("created_at"),
                    }
                    for c in partner_node.get("children", [])
                ],
            },
        )

    if kind == "buyer":
        buyer: BuyerProfile = entity
        detail = serialize_customer_detail(db, buyer, adjacency=adjacency)
        member_only = bool(roles.intersection({MEMBER, CUSTOMER})) and not roles.intersection(
            set(BACKOFFICE_ROLES + STAFF_ROLES + [RERA_AGENT, "LEADER"])
        )
        if member_only:
            detail = detail.model_copy(update={"left_branch_count": 0, "right_branch_count": 0})
        elif RERA_AGENT in roles or "LEADER" in roles or roles.intersection(STAFF_ROLES):
            detail = redact_customer_kyc_for_operations(detail)
        node = build_buyer_tree_node(db, buyer, current_depth=1, max_depth=2, adjacency=adjacency)
        total_sqft = float(sum((p.area_sqft for p in detail.plots), 0))
        if member_only:
            node.update({
                "left": None, "right": None, "children": [], "has_children": False,
                "left_count": 0, "right_count": 0, "total_downline": 0, "total_direct": 0,
            })
        sponsor_info = None
        if detail.sponsor_name:
            sponsor_info = {
                "id": str(detail.sponsor_user_id or detail.sponsor_buyer_id or detail.assigned_agent_id or ""),
                "name": detail.sponsor_name,
                "phone": detail.sponsor_code or "",
                "member_id": detail.sponsor_code or "DIRECT",
                "side": detail.placement_side or "LEFT",
            }
        return APIResponse(
            success=True,
            message="Customer hierarchy details loaded",
            data={
                "user": {
                    "id": str(buyer.user_id or buyer.id),
                    "name": buyer.full_name,
                    "email": buyer.email,
                    "phone": buyer.mobile_number,
                    "is_active": True,
                    "roles": ["CUSTOMER"],
                    "created_at": node["created_at"],
                },
                "buyer_profile": detail.model_dump(mode="json"),
                "membership": {
                    "number": buyer.buyer_code,
                    "plan_code": detail.profile_status,
                    "plan_name": detail.allocated_plot_label or "Direct Plot Buyer",
                    "tier": detail.allocated_stage or "Onboarding",
                    "joining_fee": float(detail.total_invested),
                    "land_sqft": total_sqft,
                    "current_stage": buyer.tree_stage or 1,
                    "status": detail.profile_status,
                    "profile_status": detail.profile_status,
                    "kyc_status": detail.kyc_status,
                },
                "sponsor": sponsor_info,
                "counts": {
                    "left_count": node["left_count"],
                    "right_count": node["right_count"],
                    "total_downline": node["total_downline"],
                    "direct_count": node["total_direct"],
                },
                "direct_downlines": [] if member_only else [
                    {
                        "id": c["id"],
                        "name": c["name"],
                        "phone": c.get("phone") or "",
                        "member_id": c["member_id"],
                        "side": c.get("placement_side", "LEFT"),
                        "stage": c.get("stage", 1),
                        "status": c.get("profile_status", "PENDING"),
                        "created_at": c.get("created_at"),
                    }
                    for c in node.get("children", [])
                ],
            },
        )

    # Fallback user node
    u: User = entity
    return APIResponse(
        success=True,
        message="User node loaded",
        data={
            "user": {
                "id": str(u.id),
                "name": u.full_name,
                "email": u.email,
                "phone": u.phone,
                "is_active": u.is_active,
                "roles": [r.name for r in (u.roles or [])],
                "created_at": u.created_at.strftime("%Y-%m-%d") if u.created_at else None,
            },
            "membership": None,
            "sponsor": None,
            "counts": {"left_count": 0, "right_count": 0, "total_downline": 0, "direct_count": 0},
            "direct_downlines": [],
        },
    )
