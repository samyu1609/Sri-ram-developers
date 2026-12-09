"""Receipts (Phase 21 part 2): number allocation after verification, and PDF data assembly.

Rule: a receipt number exists ONLY for a VERIFIED (later possibly REFUNDED) payment. It is allocated inside
``booking_service.verify_or_reject_payment`` in the same transaction as the balance update and the ledger row, from a
per-year counter row that is locked by the upsert, so numbers are sequential and a rolled-back verification
leaves no gap. Database triggers (``finance_guards.RECEIPT_*``) back this up.
"""
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException
from backend.app.models.auth import User
from backend.app.models.financial import FinancialTransaction, Payment
from backend.app.models.land import LandRecord
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.membership import BuyerProfile
from backend.app.services import receipt_pdf
from backend.app.services.receipt_pdf import ISSUABLE_STATUSES

RECEIPT_PREFIX = "SRC-RCPT"


def receipt_available(payment: Payment) -> bool:
    return bool(payment.receipt_number) and payment.status in ISSUABLE_STATUSES


def next_receipt_number(db: Session, now: Optional[datetime] = None) -> str:
    """Allocate ``SRC-RCPT-<year>-<6 digits>`` from a locked per-year counter (``id_sequences`` row)."""
    from backend.app.models.system import IdSequence
    year = (now or datetime.now(timezone.utc)).year
    dialect = db.get_bind().dialect.name
    if dialect == "postgresql":
        insert = pg_insert
    elif dialect == "sqlite":
        insert = sqlite_insert
    else:
        raise RuntimeError(f"No concurrency-safe receipt allocator for database dialect '{dialect}'")
    stmt = (insert(IdSequence).values(name=f"receipt-{year}", value=1)
            .on_conflict_do_update(index_elements=[IdSequence.name], set_={"value": IdSequence.value + 1})
            .returning(IdSequence.value))
    n = int(db.execute(stmt).scalar_one())
    return f"{RECEIPT_PREFIX}-{year}-{n:06d}"


def _fmt_dt(value: Optional[datetime]) -> Optional[str]:
    return value.strftime("%d %b %Y %H:%M UTC") if value else None


def receipt_pdf_for_payment(db: Session, payment: Payment) -> bytes:
    """Render the PDF from stored data. Refuses (409) unless the receipt is genuinely issued."""
    if not receipt_available(payment):
        raise AppException(
            "No receipt has been issued for this payment. A receipt is issued only after the payment is verified.",
            status_code=409, error_code="RECEIPT_NOT_ISSUED",
        )
    booking = db.query(PlotBooking).filter(PlotBooking.id == payment.booking_id).first()
    buyer = db.query(BuyerProfile).filter(BuyerProfile.id == booking.buyer_id).first() if booking else None
    plot = db.query(LandRecord).filter(LandRecord.id == booking.plot_id).first() if booking else None
    verifier = db.query(User).filter(User.id == payment.verified_by).first() if payment.verified_by else None
    # The balances printed are the immutable ledger snapshot taken when THIS payment was verified.
    entry = (db.query(FinancialTransaction)
             .filter(FinancialTransaction.payment_id == payment.id,
                     FinancialTransaction.transaction_type.in_(("TOKEN_RECEIPT", "MILESTONE_RECEIPT")))
             .order_by(FinancialTransaction.created_at.asc()).first())
    layout = getattr(plot, "layout_name", None)
    if layout is None and plot is not None and getattr(plot, "layout_project", None) is not None:
        layout = getattr(plot.layout_project, "name", None)
    return receipt_pdf.build_receipt_pdf({
        "receipt_number": payment.receipt_number,
        "status": payment.status,
        "issued_on": (payment.verified_at.strftime("%d %b %Y") if payment.verified_at else None),
        "company_name": settings.PROJECT_NAME,
        "buyer_name": getattr(buyer, "full_name", None),
        "buyer_code": getattr(buyer, "buyer_code", None),
        "plot_number": getattr(plot, "plot_number", None),
        "layout_name": layout,
        "booking_number": getattr(booking, "booking_number", None),
        "payment_stage": payment.payment_stage,
        "payment_method": payment.payment_method,
        "transaction_reference": payment.transaction_reference,
        "amount": payment.amount,
        "refunded_amount": payment.refunded_amount,
        "agreed_total": getattr(booking, "agreed_total_price", None),
        "paid_after": entry.booking_paid_after if entry is not None else None,
        "balance_after": entry.booking_balance_after if entry is not None else None,
        "verified_by": getattr(verifier, "full_name", None),
        "verified_at": _fmt_dt(payment.verified_at),
    })
