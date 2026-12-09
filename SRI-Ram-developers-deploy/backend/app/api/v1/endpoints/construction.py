from datetime import datetime, timezone
from decimal import Decimal
from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, require_roles
from backend.app.core.roles import ADMIN_ROLES, BACKOFFICE_ROLES, FINANCE_ROLES
from backend.app.models.auth import User
from backend.app.models.construction import (
    ConstructionExpense,
    ConstructionMilestone,
    ConstructionProgressLog,
    ConstructionProject,
)
from backend.app.models.land import LandRecord
from backend.app.models.membership import BuyerProfile
from backend.app.schemas.base import APIResponse
from backend.app.schemas.construction import (
    ConstructionExpenseCreate,
    ConstructionExpenseResponse,
    ConstructionMilestoneCreate,
    ConstructionMilestoneResponse,
    ConstructionMilestoneUpdate,
    ConstructionProgressCreate,
    ConstructionProgressResponse,
    ConstructionProjectResponse,
    ConstructionRequestCreate,
    ConstructionStageUpdate,
)
from backend.app.services.audit_service import log_audit_event

router = APIRouter()

APPROVAL_STAGES = {"ESTIMATE_APPROVED", "AGREEMENT_SIGNED", "COMPLETED", "HANDED_OVER"}


def _serialize_project(db: Session, p: ConstructionProject) -> ConstructionProjectResponse:
    buyer = db.query(BuyerProfile).filter(BuyerProfile.id == p.buyer_id).first()
    plot = db.query(LandRecord).filter(LandRecord.id == p.plot_id).first()
    total_exp = sum((Decimal(str(e.total_cost or 0)) for e in p.expenses), Decimal("0"))
    resp = ConstructionProjectResponse.model_validate(p)
    resp.buyer_name = buyer.full_name if buyer else ""
    resp.plot_number = plot.plot_number if plot else ""
    resp.total_expenses = total_exp
    return resp


@router.get("/projects", response_model=APIResponse[List[ConstructionProjectResponse]])
def list_construction_projects(
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(BACKOFFICE_ROLES)),
):
    rows = db.query(ConstructionProject).order_by(ConstructionProject.created_at.desc()).limit(limit).all()
    return APIResponse(success=True, data=[_serialize_project(db, r) for r in rows])


@router.post("/projects", response_model=APIResponse[ConstructionProjectResponse])
def create_construction_request(
    payload: ConstructionRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(BACKOFFICE_ROLES)),
):
    buyer = db.query(BuyerProfile).filter(BuyerProfile.id == payload.buyer_id).first()
    if not buyer:
        raise HTTPException(status_code=404, detail="Member / Buyer profile not found")
    plot = db.query(LandRecord).filter(LandRecord.id == payload.plot_id).first()
    if not plot:
        raise HTTPException(status_code=404, detail="Plot record not found")

    existing = (
        db.query(ConstructionProject)
        .filter(
            ConstructionProject.plot_id == payload.plot_id,
            ConstructionProject.status.notin_(["REJECTED", "HANDED_OVER"]),
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Active construction project {existing.project_code} already exists for this plot",
        )

    count = db.query(ConstructionProject).count()
    code = f"CON-{datetime.now(timezone.utc).year}-{count + 1:04d}"
    project = ConstructionProject(
        project_code=code,
        buyer_id=payload.buyer_id,
        plot_id=payload.plot_id,
        booking_id=payload.booking_id,
        requirements=payload.requirements,
        supporting_doc_url=payload.supporting_doc_url,
        status="REQUESTED",
    )
    db.add(project)
    db.flush()
    log_audit_event(
        db,
        user_id=current_user.id,
        action="CREATE",
        entity_name="construction_projects",
        entity_id=project.id,
        new_values={"project_code": code, "status": "REQUESTED"},
    )
    db.commit()
    db.refresh(project)
    return APIResponse(success=True, message="Construction request created", data=_serialize_project(db, project))


@router.patch("/projects/{project_id}/stage", response_model=APIResponse[ConstructionProjectResponse])
def update_construction_stage(
    project_id: UUID,
    payload: ConstructionStageUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(BACKOFFICE_ROLES)),
):
    project = db.query(ConstructionProject).filter(ConstructionProject.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Construction project not found")

    if payload.status in APPROVAL_STAGES:
        user_roles = {r.name.upper() for r in current_user.roles}
        if not user_roles.intersection(set(FINANCE_ROLES) | set(ADMIN_ROLES)):
            raise HTTPException(status_code=403, detail="Only authorized Admin/Finance staff may approve this stage")

    old_status = project.status
    project.status = payload.status
    now = datetime.now(timezone.utc)
    if payload.assigned_engineer_id is not None:
        project.assigned_engineer_id = payload.assigned_engineer_id
    if payload.inspection_findings is not None:
        project.inspection_findings = payload.inspection_findings
        project.inspection_date = now
    if payload.site_photo_url is not None:
        project.site_photo_url = payload.site_photo_url
    if payload.estimate_amount is not None:
        project.estimate_amount = payload.estimate_amount
    if payload.estimate_items is not None:
        project.estimate_items = payload.estimate_items
    if payload.approved_amount is not None:
        project.approved_amount = payload.approved_amount
    if payload.approval_remarks is not None:
        project.approval_remarks = payload.approval_remarks
    if payload.agreement_number is not None:
        project.agreement_number = payload.agreement_number
        project.agreement_date = now
    if payload.signed_agreement_url is not None:
        project.signed_agreement_url = payload.signed_agreement_url
    if payload.quality_checklist is not None:
        project.quality_checklist = payload.quality_checklist
    if payload.defects_notes is not None:
        project.defects_notes = payload.defects_notes
    if payload.completion_certificate_no is not None:
        project.completion_certificate_no = payload.completion_certificate_no
        project.completion_date = now
    if payload.handover_acknowledged_by is not None:
        project.handover_acknowledged_by = payload.handover_acknowledged_by
        project.handover_date = now

    log_audit_event(
        db,
        user_id=current_user.id,
        action="UPDATE_STAGE",
        entity_name="construction_projects",
        entity_id=project.id,
        old_values={"status": old_status},
        new_values={"status": project.status},
    )
    db.commit()
    db.refresh(project)
    return APIResponse(success=True, message=f"Stage updated to {project.status}", data=_serialize_project(db, project))


@router.post("/projects/{project_id}/milestones", response_model=APIResponse[ConstructionMilestoneResponse])
def add_milestone(
    project_id: UUID,
    payload: ConstructionMilestoneCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(BACKOFFICE_ROLES)),
):
    project = db.query(ConstructionProject).filter(ConstructionProject.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Construction project not found")
    m = ConstructionMilestone(project_id=project_id, **payload.model_dump())
    db.add(m)
    db.flush()
    log_audit_event(db, user_id=current_user.id, action="CREATE_MILESTONE", entity_name="construction_milestones", entity_id=m.id, new_values={"project_id": str(project_id), "title": m.title, "status": m.status})
    db.commit()
    db.refresh(m)
    return APIResponse(success=True, data=ConstructionMilestoneResponse.model_validate(m))


@router.patch("/milestones/{milestone_id}", response_model=APIResponse[ConstructionMilestoneResponse])
def update_milestone(
    milestone_id: UUID,
    payload: ConstructionMilestoneUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(BACKOFFICE_ROLES)),
):
    m = db.query(ConstructionMilestone).filter(ConstructionMilestone.id == milestone_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Milestone not found")
    changes = payload.model_dump(exclude_unset=True)
    old_values = {k: getattr(m, k) for k in changes}
    for k, v in changes.items():
        setattr(m, k, v)
    log_audit_event(db, user_id=current_user.id, action="UPDATE_MILESTONE", entity_name="construction_milestones", entity_id=m.id, old_values=old_values, new_values=changes)
    db.commit()
    db.refresh(m)
    return APIResponse(success=True, data=ConstructionMilestoneResponse.model_validate(m))


@router.post("/projects/{project_id}/expenses", response_model=APIResponse[ConstructionExpenseResponse])
def add_expense(
    project_id: UUID,
    payload: ConstructionExpenseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(BACKOFFICE_ROLES)),
):
    project = db.query(ConstructionProject).filter(ConstructionProject.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Construction project not found")
    total = payload.quantity * payload.unit_cost
    e = ConstructionExpense(
        project_id=project_id,
        expense_type=payload.expense_type,
        description=payload.description,
        quantity=payload.quantity,
        unit_cost=payload.unit_cost,
        total_cost=total,
        expense_date=payload.expense_date,
        recorded_by=current_user.id,
    )
    db.add(e)
    db.flush()
    log_audit_event(db, user_id=current_user.id, action="CREATE_EXPENSE", entity_name="construction_expenses", entity_id=e.id, new_values={"project_id": str(project_id), "total_cost": str(total), "expense_type": e.expense_type})
    db.commit()
    db.refresh(e)
    return APIResponse(success=True, data=ConstructionExpenseResponse.model_validate(e))


@router.post("/projects/{project_id}/progress", response_model=APIResponse[ConstructionProgressResponse])
def add_progress_log(
    project_id: UUID,
    payload: ConstructionProgressCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(BACKOFFICE_ROLES)),
):
    project = db.query(ConstructionProject).filter(ConstructionProject.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Construction project not found")
    if payload.milestone_id:
        milestone = db.query(ConstructionMilestone).filter(
            ConstructionMilestone.id == payload.milestone_id,
            ConstructionMilestone.project_id == project_id,
        ).first()
        if not milestone:
            raise HTTPException(status_code=404, detail="Milestone does not belong to this construction project")
    log = ConstructionProgressLog(
        project_id=project_id,
        milestone_id=payload.milestone_id,
        summary=payload.summary,
        photo_url=payload.photo_url,
        document_url=payload.document_url,
        logged_by=current_user.id,
    )
    db.add(log)
    db.flush()
    log_audit_event(db, user_id=current_user.id, action="CREATE_PROGRESS_LOG", entity_name="construction_progress_logs", entity_id=log.id, new_values={"project_id": str(project_id), "milestone_id": str(payload.milestone_id) if payload.milestone_id else None, "summary": payload.summary})
    db.commit()
    db.refresh(log)
    return APIResponse(success=True, data=ConstructionProgressResponse.model_validate(log))
