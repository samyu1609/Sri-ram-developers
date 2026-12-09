"""Compatibility routes under /api/v1/membership for Customer Portal & KYC endpoints."""
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_active_user, require_roles
from backend.app.api.v1.endpoints.customers import list_customers
from backend.app.core.database import get_db
from backend.app.core.roles import FINANCE_ROLES
from backend.app.models.auth import User
from backend.app.models.membership import BuyerProfile
from backend.app.schemas.base import APIResponse
from backend.app.services.customer_hierarchy_service import (
    apply_customer_status_update,
    find_buyer_by_identifier,
    serialize_customer_detail,
)

router = APIRouter()


@router.get("/applications")
def list_buyer_applications_compat(
    status_filter: Optional[str] = Query(None, alias="status"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Compatibility alias returning Buyer Profiles + Profile Status (zero MLM tiers)."""
    normalized = status_filter
    if status_filter and status_filter.upper() == "PENDING_VERIFICATION":
        normalized = "PENDING"
    return list_customers(
        status_filter=normalized,
        profile_status=None,
        kyc_status=None,
        search=None,
        skip=skip,
        limit=limit,
        db=db,
        current_user=current_user,
    )


@router.patch("/applications/{app_id}/status")
def review_buyer_application_compat(
    app_id: str,
    status_update: str = Query(...),
    notes: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(FINANCE_ROLES)),
):
    """Compatibility status transition mapping legacy review states onto compliant profile statuses."""
    buyer = find_buyer_by_identifier(db, app_id)
    mapped = status_update.strip().upper()
    if mapped in {"APPROVED_ACTIVE", "VERIFIED", "APPROVED"}:
        mapped = "KYC_VERIFIED"
    elif mapped in {"REJECTED", "SUBMITTED", "PENDING_VERIFICATION"}:
        mapped = "PENDING"

    updated = apply_customer_status_update(
        db,
        buyer,
        profile_status=mapped,
        actor=current_user,
        kyc_notes=notes,
    )
    return APIResponse(
        success=True,
        message=f"Profile status updated to {updated.profile_status}",
        data=serialize_customer_detail(db, updated),
    )


@router.get("/my-membership")
def get_my_buyer_summary_compat(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Compatibility summary returning buyer KYC/profile status and booked plot metrics."""
    buyer = db.query(BuyerProfile).filter(BuyerProfile.user_id == current_user.id).first()
    if not buyer:
        return APIResponse(
            success=True,
            message="No buyer profile registered",
            data={"has_membership": False, "status": "PENDING", "profile_status": "PENDING"},
        )
    detail = serialize_customer_detail(db, buyer)
    total_sqft = float(sum((p.area_sqft for p in detail.plots), 0))
    return APIResponse(
        success=True,
        message="Buyer profile summary retrieved",
        data={
            "has_membership": True,
            "membership_number": detail.buyer_code,
            "buyer_code": detail.buyer_code,
            "status": detail.profile_status,
            "profile_status": detail.profile_status,
            "kyc_status": detail.kyc_status,
            "start_date": detail.joined_date.strftime("%Y-%m-%d"),
            "current_stage": detail.tree_stage,
            "plan_name": detail.allocated_plot_label or "Direct Plot Buyer",
            "tier": detail.allocated_stage,
            "land_allocation_sqft": total_sqft,
            "stage_status": detail.allocated_stage,
            "total_invested": float(detail.total_invested),
            "sponsor_name": detail.sponsor_name,
            "assigned_agent_name": detail.assigned_agent_name,
        },
    )
