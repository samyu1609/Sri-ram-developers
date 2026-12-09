"""Phase 21 part 3 - gateway callback intake (Razorpay) and evidence review for Accounts.

The webhook is NOT behind a login: its only credential is the HMAC signature on the raw body. It records evidence
and never verifies a payment (see ``services/gateway_evidence_service``)."""
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile
from sqlalchemy.orm import Session

from backend.app.api.deps import require_permissions, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import NotFoundException
from backend.app.core.roles import FINANCE_ROLES
from backend.app.models.auth import User
from backend.app.models.financial import Payment, PaymentEvidence
from backend.app.schemas.base import APIResponse
from backend.app.core.config import settings
from backend.app.core.exceptions import AppException
from backend.app.services import bank_statement_service, gateway_evidence_service as svc

router = APIRouter()


async def _raw_body(request: Request) -> bytes:
    """The exact bytes received - the signature is computed over these, never over re-serialised JSON."""
    return await request.body()


@router.post("/gateway/webhook/{provider}", include_in_schema=True)
def gateway_webhook(
    provider: str, request: Request,
    raw: bytes = Depends(_raw_body),
    db: Session = Depends(get_db),
):
    """Razorpay (and only configured providers) call this. 200 = received (also for duplicates / ignored events)."""
    headers = {k.lower(): v for k, v in request.headers.items()}
    ip = request.client.host if request.client else None
    result = svc.ingest_webhook(db, provider, raw, headers, ip)
    return {"success": True, **result}


@router.get("/payments/{payment_id}/evidence")
def payment_evidence(
    payment_id: UUID,
    _r: User = Depends(require_roles(FINANCE_ROLES)),
    _perm: User = Depends(require_permissions("payments:read")),
    db: Session = Depends(get_db),
):
    """Everything a gateway/bank reported for this payment's reference, and whether the exact amount matches."""
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if payment is None:
        raise NotFoundException("Payment record not found")
    rows = svc.evidence_for_payment(db, payment)
    matched = svc.matching_evidence(db, payment)
    return APIResponse(success=True, message="Payment evidence", data={
        "payment_id": str(payment.id), "transaction_reference": payment.transaction_reference,
        "amount": str(payment.amount), "evidence_matches": matched is not None,
        "matching_evidence_id": str(matched.id) if matched is not None else None,
        "items": [svc.evidence_out(r) for r in rows],
    })


@router.get("/gateway/evidence")
def list_gateway_evidence(
    only_unmatched: bool = Query(False),
    source: Optional[str] = Query(None, pattern="^(GATEWAY|BANK_STATEMENT)$"),
    evidence_status: Optional[str] = Query(None, pattern="^(CAPTURED|FAILED|REFUNDED)$"),
    page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
    _r: User = Depends(require_roles(FINANCE_ROLES)),
    _perm: User = Depends(require_permissions("payments:read")),
    db: Session = Depends(get_db),
):
    q = db.query(PaymentEvidence)
    if only_unmatched:
        q = q.filter(PaymentEvidence.matched_payment_id.is_(None))
    if source:
        q = q.filter(PaymentEvidence.source == source)
    if evidence_status:
        q = q.filter(PaymentEvidence.evidence_status == evidence_status)
    total = q.count()
    rows = (q.order_by(PaymentEvidence.created_at.desc(), PaymentEvidence.id)
            .offset((page - 1) * page_size).limit(page_size).all())
    return APIResponse(success=True, message="Gateway evidence", data=[svc.evidence_out(r) for r in rows],
                       meta={"page": page, "page_size": page_size, "total": total,
                             "total_pages": max((total + page_size - 1) // page_size, 1)})


async def _statement_upload(file: UploadFile = File(...)) -> tuple:
    """Read the upload with a hard size cap so an oversized file is never held in memory."""
    limit = settings.BANK_STATEMENT_MAX_BYTES
    content = await file.read(limit + 1)
    if len(content) > limit:
        raise AppException(f"The file is larger than {limit // 1000} KB.", 413, "FILE_TOO_LARGE")
    return (file.filename or "statement", content)


@router.post("/bank-statements/upload")
def upload_bank_statement(
    request: Request,
    upload: tuple = Depends(_statement_upload),
    current_user: User = Depends(require_roles(FINANCE_ROLES)),
    _perm: User = Depends(require_permissions("payments:verify")),
    db: Session = Depends(get_db),
):
    """Accounts/Admin: upload a bank statement (.csv / .xlsx, any bank layout). Credits become EVIDENCE and are matched
    to PENDING payments by reference + exact amount. Nothing is verified here. Safe to re-upload overlapping files."""
    filename, content = upload
    ip = request.client.host if request.client else None
    summary = bank_statement_service.ingest_statement(db, current_user, filename, content, ip)
    return APIResponse(success=True, message=(
        f"{summary['new_evidence']} new credit(s) recorded, {summary['matched_pending_payments']} matched to pending "
        f"payments, {summary['duplicates_skipped']} already uploaded."), data=summary)


@router.get("/reconciliation/pending")
def pending_with_evidence(
    limit: int = Query(100, ge=1, le=200),
    _r: User = Depends(require_roles(FINANCE_ROLES)),
    _perm: User = Depends(require_permissions("payments:read")),
    db: Session = Depends(get_db),
):
    """Pending payments, oldest first, each flagged with whether a gateway callback or bank-statement credit with the
    same reference and exact amount exists. This is the Accounts worklist."""
    pays = db.query(Payment).filter(Payment.status == "PENDING").order_by(Payment.created_at.asc()).limit(limit).all()
    items = []
    for p in pays:
        ev = svc.matching_evidence(db, p)
        items.append({
            "id": str(p.id), "booking_id": str(p.booking_id), "transaction_reference": p.transaction_reference,
            "amount": str(p.amount), "payment_method": p.payment_method, "payment_stage": p.payment_stage,
            "submitted_at": p.created_at.isoformat() if p.created_at else None,
            "evidence_matches": ev is not None, "evidence_source": ev.source if ev is not None else None,
            "evidence_id": str(ev.id) if ev is not None else None,
        })
    return APIResponse(success=True, message="Pending payments with evidence status", data=items,
                       meta={"require_evidence": bool(settings.REQUIRE_PAYMENT_EVIDENCE)})
