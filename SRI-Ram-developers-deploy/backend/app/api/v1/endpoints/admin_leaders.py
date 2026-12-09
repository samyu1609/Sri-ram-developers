"""Phase 18 - Admin Leader Management API  (/api/v1/admin/leaders).  ADMIN / SUPER_ADMIN only."""
import csv
import io
from datetime import date
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile
from pydantic import ValidationError
from sqlalchemy.orm import Session

from backend.app.api.deps import require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException
from backend.app.core.roles import ADMIN_ROLES
from backend.app.models.auth import User
from backend.app.schemas.base import APIResponse
from backend.app.schemas.leader import (
    DemoSeedRequest, KycDecision, KycStatus, LeaderCreate, LeaderOut, LeaderStatus, LeaderUpdate, ReasonBody, SlotGrantCreate, SlotRevoke, StatusChange,
    FeeDecision, FeeRecord, FeeRefundDecision, FeeRefundRequest,
)
from backend.app.services import leader_service as svc
from backend.app.services import leader_fee_service as fees
from backend.app.services import leader_slot_service as slots
from backend.app.services.audit_service import log_audit_event

router = APIRouter()
Admin = Depends(require_roles(ADMIN_ROLES))


def _ip(request: Request) -> Optional[str]:
    return request.client.host if request.client else None


def _filters(search, status, kyc_status, is_synthetic, period, created_from, created_to):
    return dict(search=search, status=status, kyc_status=kyc_status, is_synthetic=is_synthetic, period=period,
                created_from=created_from, created_to=created_to)


# NOTE: static paths are declared before "/{leader_id}" so they are never captured as an ID.
@router.get("", response_model=APIResponse[list[LeaderOut]])
def list_leaders(
    search: Optional[str] = Query(None, max_length=100),
    status: Optional[LeaderStatus] = None,
    kyc_status: Optional[KycStatus] = None,
    is_synthetic: Optional[bool] = None,
    period: Optional[str] = Query(None, pattern=r"^\d{6}$", description="YYYYMM of the generated ID"),
    created_from: Optional[date] = None,
    created_to: Optional[date] = None,
    sort: str = Query("created_at", pattern="^(created_at|login_id|reference_id|status|kyc_status|business_name|full_name|city)$"),
    order: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1, le=100000),
    page_size: int = Query(25, ge=1, le=100),
    db: Session = Depends(get_db),
    admin: User = Admin,
):
    rows, total = svc.list_leaders(db, page=page, page_size=page_size, sort=sort, order=order,
                                   **_filters(search, status, kyc_status, is_synthetic, period, created_from, created_to))
    return APIResponse(success=True, message=f"Retrieved {len(rows)} leaders", data=[svc.to_out(r) for r in rows],
                       meta={"total": total, "page": page, "page_size": page_size,
                             "pages": max(1, -(-total // page_size))})


@router.post("", response_model=APIResponse[LeaderOut], status_code=201)
def create_leader(body: LeaderCreate, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    a = svc.create_leader(db, admin, body, ip=_ip(request))
    return APIResponse(success=True, message=f"Leader {a.login_id} created as Draft", data=svc.to_out(a))


@router.post("/import-csv", status_code=201)
async def import_leaders_csv(request: Request, file: UploadFile = File(...), db: Session = Depends(get_db), admin: User = Admin):
    """Atomic CSV intake using the same validated identity/contact fields as single Leader creation."""
    raw = await file.read(1_000_001)
    await file.close()
    if len(raw) > 1_000_000:
        raise AppException("CSV file must be 1 MB or smaller.", 413, "IMPORT_TOO_LARGE")
    try:
        source = raw.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(source, newline=""))
        fields = reader.fieldnames or []
        if len(fields) != len(set(fields)):
            raise AppException("CSV contains duplicate column names.", 422, "BAD_IMPORT_COLUMNS")
        required = {name for name, field in LeaderCreate.model_fields.items() if field.is_required()}
        allowed = set(LeaderCreate.model_fields)
        if not required.issubset(fields) or not set(fields).issubset(allowed):
            raise AppException("CSV headers must use Leader form field names and include every required field.", 422,
                               "BAD_IMPORT_COLUMNS", details={"required": sorted(required), "allowed": sorted(allowed)})
        items = list(reader)
    except UnicodeDecodeError as exc:
        raise AppException("CSV must be UTF-8 encoded.", 422, "BAD_IMPORT_ENCODING") from exc
    except csv.Error as exc:
        raise AppException("CSV format is invalid.", 422, "BAD_IMPORT_FORMAT") from exc
    if not 1 <= len(items) <= 32:
        raise AppException("Upload between 1 and 32 Leader rows per file.", 422, "BAD_IMPORT_SIZE")
    validated = []
    errors = []
    for row_number, item in enumerate(items, start=2):
        try:
            if None in item:
                raise ValueError("Row has more values than the header")
            validated.append(LeaderCreate.model_validate(item))
        except (ValidationError, ValueError) as exc:
            fields = (["/".join(str(x) for x in err.get("loc", ())) or "row" for err in exc.errors()]
                      if isinstance(exc, ValidationError) else ["row"])
            errors.append({"row": row_number, "fields": fields})
    if errors:
        raise AppException("Some CSV rows need correction. Nothing was imported.", 422, "IMPORT_VALIDATION_FAILED",
                           details={"rows": errors})
    created = svc.create_leaders_bulk(db, admin, validated, ip=_ip(request))
    return APIResponse(success=True, message=f"Imported {len(created)} Leaders as Drafts",
                       data=[svc.to_out(row) for row in created])


@router.get("/summary")
def leader_summary(db: Session = Depends(get_db), admin: User = Admin):
    return APIResponse(success=True, message="Leader summary", data=svc.summary(db))


@router.get("/export")
def export_leaders(
    request: Request,
    search: Optional[str] = Query(None, max_length=100),
    status: Optional[LeaderStatus] = None,
    kyc_status: Optional[KycStatus] = None,
    is_synthetic: Optional[bool] = None,
    period: Optional[str] = Query(None, pattern=r"^\d{6}$"),
    created_from: Optional[date] = None,
    created_to: Optional[date] = None,
    sort: str = Query("created_at", pattern="^(created_at|login_id|reference_id|status|kyc_status|business_name|full_name|city)$"),
    order: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    admin: User = Admin,
):
    f = _filters(search, status, kyc_status, is_synthetic, period, created_from, created_to)
    body, n = svc.export_csv(db, sort=sort, order=order, **f)
    log_audit_event(db, user_id=admin.id, action="LEADER_REGISTER_EXPORTED", entity_name=svc.ENTITY, entity_id=None,
                    new_values={"rows": n, "filters": {k: str(v) for k, v in f.items() if v not in (None, "")}},
                    ip_address=_ip(request))
    db.commit()
    return Response(content="﻿" + body, media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="leader-register.csv"',
                             "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})


@router.post("/demo-seed", status_code=201)
def seed_demo(request: Request, body: DemoSeedRequest = DemoSeedRequest(), db: Session = Depends(get_db), admin: User = Admin):
    """QA only: create synthetic demo Leaders. Refused unless the environment explicitly allows it."""
    created = svc.create_demo_leaders(db, admin, body.count, ip=_ip(request))
    return APIResponse(success=True, message=f"{len(created)} synthetic demo Leaders created",
                       data={"count": len(created), "first": created[0].login_id, "last": created[-1].login_id})


@router.get("/{leader_id}", response_model=APIResponse[LeaderOut])
def get_leader(leader_id: UUID, db: Session = Depends(get_db), admin: User = Admin):
    return APIResponse(success=True, message="Leader retrieved", data=svc.to_out(svc._get(db, leader_id)))


@router.patch("/{leader_id}", response_model=APIResponse[LeaderOut])
def update_leader(leader_id: UUID, body: LeaderUpdate, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    a = svc.update_leader(db, admin, leader_id, body, ip=_ip(request))
    return APIResponse(success=True, message="Leader updated", data=svc.to_out(a))


@router.post("/{leader_id}/kyc", response_model=APIResponse[LeaderOut])
def review_kyc(leader_id: UUID, body: KycDecision, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    a = svc.review_kyc(db, admin, leader_id, body.decision, body.note, ip=_ip(request))
    return APIResponse(success=True, message=f"KYC marked {a.kyc_status}", data=svc.to_out(a))


@router.post("/{leader_id}/status", response_model=APIResponse[LeaderOut])
def set_status(leader_id: UUID, body: StatusChange, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    a = svc.change_status(db, admin, leader_id, body.status, body.reason, ip=_ip(request))
    return APIResponse(success=True, message=f"Status is now {a.status}", data=svc.to_out(a))


@router.post("/{leader_id}/send-activation", response_model=APIResponse[LeaderOut])
def send_activation(leader_id: UUID, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    a = svc.send_activation(db, admin, leader_id, resend=False, ip=_ip(request))
    return APIResponse(success=True, message=_delivery_message(a), data=svc.to_out(a))


@router.post("/{leader_id}/resend-activation", response_model=APIResponse[LeaderOut])
def resend_activation(leader_id: UUID, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    a = svc.send_activation(db, admin, leader_id, resend=True, ip=_ip(request))
    return APIResponse(success=True, message=_delivery_message(a), data=svc.to_out(a))


@router.post("/{leader_id}/suspend", response_model=APIResponse[LeaderOut])
def suspend(leader_id: UUID, body: ReasonBody, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    a = svc.change_status(db, admin, leader_id, "SUSPENDED", body.reason, ip=_ip(request))
    return APIResponse(success=True, message="Leader suspended; all sessions revoked", data=svc.to_out(a))


@router.post("/{leader_id}/reactivate", response_model=APIResponse[LeaderOut])
def reactivate(leader_id: UUID, body: ReasonBody, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    a = svc.change_status(db, admin, leader_id, "ACTIVE", body.reason, ip=_ip(request))
    return APIResponse(success=True, message="Leader reactivated", data=svc.to_out(a))


@router.get("/{leader_id}/slots")
def get_slots(leader_id: UUID, db: Session = Depends(get_db), admin: User = Admin):
    return APIResponse(success=True, message="Direct slot allowance", data=slots.summary(db, leader_id))


@router.post("/{leader_id}/slots/grant", status_code=201)
def grant_slots(leader_id: UUID, body: SlotGrantCreate, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    data = slots.grant(db, admin, leader_id, body.extra_slots, body.reason, _ip(request))
    return APIResponse(success=True, message=f"{body.extra_slots} extra direct slot(s) opened", data=data)


@router.post("/{leader_id}/slots/{grant_id}/revoke")
def revoke_slots(leader_id: UUID, grant_id: UUID, body: SlotRevoke, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    data = slots.revoke(db, admin, leader_id, grant_id, body.reason, _ip(request))
    return APIResponse(success=True, message="Slot grant revoked", data=data)


@router.get("/{leader_id}/fee")
def get_fee(leader_id: UUID, db: Session = Depends(get_db), admin: User = Admin):
    return APIResponse(success=True, message="Leader joining fee", data=fees.summary(db, leader_id))


@router.post("/{leader_id}/fee", status_code=201)
def record_fee(leader_id: UUID, body: FeeRecord, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    data = fees.record(db, admin, leader_id, amount=body.amount, method=body.method, reference_number=body.reference_number,
                       received_on=body.received_on, note=body.note, ip=_ip(request))
    return APIResponse(success=True, message="Fee recorded; awaiting verification", data=data)


@router.post("/{leader_id}/fee/{fee_id}/decision")
def decide_fee(leader_id: UUID, fee_id: UUID, body: FeeDecision, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    data = fees.decide(db, admin, leader_id, fee_id, body.decision, body.reason, _ip(request))
    return APIResponse(success=True, message="Fee verified" if body.decision == "VERIFY" else "Fee rejected", data=data)


@router.post("/{leader_id}/fee/{fee_id}/refund-request")
def refund_request(leader_id: UUID, fee_id: UUID, body: FeeRefundRequest, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    return APIResponse(success=True, message="Refund requested", data=fees.request_refund(db, admin, leader_id, fee_id, body.reason, _ip(request)))


@router.post("/{leader_id}/fee/{fee_id}/refund-decision")
def refund_decision(leader_id: UUID, fee_id: UUID, body: FeeRefundDecision, request: Request, db: Session = Depends(get_db), admin: User = Admin):
    data = fees.decide_refund(db, admin, leader_id, fee_id, body.decision, body.note, body.approval_reference, _ip(request))
    return APIResponse(success=True, message="Refund approved" if body.decision == "APPROVE" else "Refund rejected", data=data)


@router.get("/{leader_id}/fee/{fee_id}/receipt.pdf")
def fee_receipt(leader_id: UUID, fee_id: UUID, db: Session = Depends(get_db), admin: User = Admin):
    return Response(content=fees.receipt_pdf(db, leader_id, fee_id), media_type="application/pdf",
                    headers={"Content-Disposition": "inline; filename=leader-fee-receipt.pdf", "Cache-Control": "no-store"})


@router.get("/{leader_id}/audit")
def leader_audit(leader_id: UUID, page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=100),
                 db: Session = Depends(get_db), admin: User = Admin):
    rows, total = svc.audit_history(db, leader_id, page, page_size)
    return APIResponse(success=True, message=f"Retrieved {len(rows)} audit entries", data=rows,
                       meta={"total": total, "page": page, "page_size": page_size, "pages": max(1, -(-total // page_size))})


def _delivery_message(a) -> str:
    return {"SENT": "Activation link sent to the Leader's registered email",
            "NOT_CONFIGURED": "Activation link created but email delivery is not configured on this server",
            "FAILED": "Activation link created but the email could not be delivered; try Resend"}.get(
        a.activation_delivery or "", "Activation link created")
