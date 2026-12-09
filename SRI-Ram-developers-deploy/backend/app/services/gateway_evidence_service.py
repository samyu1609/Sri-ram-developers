"""Phase 21 part 3 - payment-gateway callbacks as EVIDENCE for Accounts.

Gateway: Razorpay (``provider = "razorpay"``). A callback is trusted only if its HMAC-SHA256 signature over the
RAW request body, keyed with the webhook secret configured in ``GATEWAY_WEBHOOK_SECRETS``, is valid.

What a verified callback can do: be stored as a ``payment_evidence`` row, be linked to a PENDING payment whose
reference and exact amount match, and notify Admins. What it can NEVER do: verify a payment, issue a receipt, or
change a booking balance. Only Accounts does that (``booking_service.verify_or_reject_payment``).

Delivery rules (Razorpay): the same event can arrive more than once and retries continue for up to 24 hours, so
events are de-duplicated on ``x-razorpay-event-id`` and the timestamp is NOT used to reject late retries.
Only the fields needed for reconciliation are kept; the customer's e-mail, phone, VPA and card data are dropped.
"""
import hashlib
import hmac
import json
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Any, Optional

from sqlalchemy import and_, func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException
from backend.app.core.logging import logger
from backend.app.models.financial import Payment, PaymentEvidence
from backend.app.services.audit_service import log_audit_event
from backend.app.services.registration_workflow_service import notify_admins

MAX_BODY_BYTES = 1_000_000
TWO_DP = Decimal("0.01")
RAZORPAY = "razorpay"

# event -> evidence_status. Every other Razorpay event is acknowledged and ignored.
_RAZORPAY_EVENTS = {"payment.captured": "CAPTURED", "payment.failed": "FAILED", "refund.processed": "REFUNDED"}


# ------------------------------------------------------------------ configuration & signature
def webhook_secrets() -> dict[str, str]:
    """``GATEWAY_WEBHOOK_SECRETS`` parsed as ``{"provider": "secret"}``. Empty / invalid -> no provider enabled."""
    raw = (settings.GATEWAY_WEBHOOK_SECRETS or "").strip()
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except ValueError:
        return {}
    if not isinstance(data, dict):
        return {}
    return {str(k).strip().lower(): v for k, v in data.items() if isinstance(v, str) and v.strip()}


def signature_valid(secret: str, raw_body: bytes, supplied_signature: Optional[str]) -> bool:
    """Constant-time HMAC-SHA256 (hex) over the raw bytes. Never re-serialise the JSON before checking."""
    if not secret or not supplied_signature:
        return False
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, supplied_signature.strip().lower())


# ------------------------------------------------------------------ Razorpay payload -> normalised evidence
def _ref(value: Any) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip().upper()
    return text[:100] or None


def _paise_to_inr(value: Any) -> Decimal:
    """Razorpay amounts are integer paise. Anything else (float, string with a point, negative, zero) is refused."""
    if isinstance(value, bool) or not isinstance(value, (int, str)):
        raise ValueError("amount must be an integer number of paise")
    try:
        paise = Decimal(str(value))
    except InvalidOperation as exc:
        raise ValueError("amount is not a number") from exc
    if paise != paise.to_integral_value() or paise <= 0:
        raise ValueError("amount must be a positive whole number of paise")
    return (paise / Decimal(100)).quantize(TWO_DP)


def parse_razorpay(body: dict) -> Optional[dict]:
    """Return the normalised evidence fields, or None for an event type we do not record."""
    event_type = str(body.get("event") or "")
    evidence_status = _RAZORPAY_EVENTS.get(event_type)
    if evidence_status is None:
        return None
    payload = body.get("payload") or {}
    payment = ((payload.get("payment") or {}).get("entity")) or {}
    if event_type == "refund.processed":
        refund = ((payload.get("refund") or {}).get("entity")) or {}
        gateway_payment_id = refund.get("payment_id") or payment.get("id")
        amount = _paise_to_inr(refund.get("amount"))
        occurred = refund.get("created_at")
    else:
        gateway_payment_id = payment.get("id")
        amount = _paise_to_inr(payment.get("amount"))
        occurred = payment.get("created_at")
    if not gateway_payment_id:
        raise ValueError("payment id missing")
    acquirer = payment.get("acquirer_data") or {}
    occurred_at = None
    if isinstance(occurred, (int, float)) and not isinstance(occurred, bool):
        occurred_at = datetime.fromtimestamp(occurred, tz=timezone.utc)
    return {
        "event_type": event_type,
        "evidence_status": evidence_status,
        "gateway_payment_id": _ref(gateway_payment_id),
        "gateway_order_id": _ref(payment.get("order_id")),
        # RRN / bank transaction id are what a customer or bank statement quotes as the "UTR".
        "bank_reference": _ref(acquirer.get("rrn") or acquirer.get("bank_transaction_id")),
        "upi_reference": _ref(acquirer.get("upi_transaction_id")),
        "amount": amount,
        "currency": str(payment.get("currency") or "INR").upper()[:10],
        "method": (str(payment.get("method"))[:30] if payment.get("method") else None),
        "occurred_at": occurred_at,
    }


# ------------------------------------------------------------------ matching
MIN_SEARCH_REF_LEN = 8      # a reference shorter than this is too likely to appear inside unrelated narration


def _reference_columns(ref_upper: str):
    """Exact match on the reference columns; for BANK STATEMENT lines also a whole-reference hit inside the narration
    text (banks put the UTR inside the narration, e.g. ``NEFT-SBIN5241...-NAME``)."""
    conds = [PaymentEvidence.gateway_payment_id == ref_upper,
             PaymentEvidence.bank_reference == ref_upper,
             PaymentEvidence.upi_reference == ref_upper]
    if len(ref_upper) >= MIN_SEARCH_REF_LEN:
        conds.append(and_(PaymentEvidence.source == "BANK_STATEMENT",
                          PaymentEvidence.search_text.contains(ref_upper, autoescape=True)))
    return or_(*conds)


def matching_evidence(db: Session, payment: Payment) -> Optional[PaymentEvidence]:
    """A CAPTURED evidence row (gateway or, later, bank statement) quoting this payment's reference with the
    EXACT same amount. ``None`` if there is none. This is what ``REQUIRE_PAYMENT_EVIDENCE`` checks."""
    ref = _ref(payment.transaction_reference)
    if not ref:
        return None
    want = Decimal(payment.amount).quantize(TWO_DP)
    rows = (db.query(PaymentEvidence)
            .filter(PaymentEvidence.evidence_status == "CAPTURED", _reference_columns(ref))
            .order_by(PaymentEvidence.created_at.asc()).all())
    for row in rows:
        if Decimal(row.amount).quantize(TWO_DP) == want and (row.currency or "INR") == (payment.currency or "INR"):
            return row
    return None


def evidence_for_payment(db: Session, payment: Payment) -> list[PaymentEvidence]:
    """Every evidence row quoting this payment's reference (matching amount or not) - for Accounts to review."""
    ref = _ref(payment.transaction_reference)
    if not ref:
        return []
    return (db.query(PaymentEvidence).filter(_reference_columns(ref))
            .order_by(PaymentEvidence.created_at.asc()).all())


def _link_to_pending_payment(db: Session, row: PaymentEvidence) -> Optional[Payment]:
    refs = [r for r in (row.gateway_payment_id, row.bank_reference, row.upi_reference) if r]
    if not refs:
        return None
    candidates = (db.query(Payment)
                  .filter(Payment.status == "PENDING", func.upper(func.trim(Payment.transaction_reference)).in_(refs))
                  .all())
    if len(candidates) != 1:
        row.match_note = "NO_PENDING_PAYMENT" if not candidates else "AMBIGUOUS_REFERENCE"
        return None
    payment = candidates[0]
    if Decimal(payment.amount).quantize(TWO_DP) != Decimal(row.amount).quantize(TWO_DP):
        row.match_note = "AMOUNT_MISMATCH"       # same reference, different amount: left for Accounts to look at
        return None
    row.matched_payment_id = payment.id
    row.match_note = "REFERENCE_AND_AMOUNT_MATCH"
    return payment


def evidence_out(row: PaymentEvidence) -> dict:
    return {
        "id": str(row.id), "source": row.source, "provider": row.provider, "event_type": row.event_type,
        "evidence_status": row.evidence_status, "gateway_payment_id": row.gateway_payment_id,
        "gateway_order_id": row.gateway_order_id, "bank_reference": row.bank_reference,
        "upi_reference": row.upi_reference, "amount": str(Decimal(row.amount).quantize(TWO_DP)),
        "currency": row.currency, "method": row.method,
        "occurred_at": row.occurred_at.isoformat() if row.occurred_at else None,
        "received_at": row.created_at.isoformat() if row.created_at else None,
        "matched_payment_id": str(row.matched_payment_id) if row.matched_payment_id else None,
        "match_note": row.match_note, "narration": row.narration, "batch_id": row.batch_id,
    }


# ------------------------------------------------------------------ ingest
def ingest_webhook(db: Session, provider: str, raw_body: bytes, headers: dict[str, str],
                   ip: Optional[str]) -> dict:
    """Authenticate, de-duplicate and record one callback. Returns ``{"status": accepted|duplicate|ignored}``.

    Raises 404 when the provider is not enabled, 413 when the body is too large and 401 for a bad signature.
    No database write happens before the signature is proven valid."""
    provider = (provider or "").strip().lower()
    secret = webhook_secrets().get(provider)
    if provider != RAZORPAY or not secret:
        raise AppException("Not found", 404, "NOT_FOUND")
    if len(raw_body) > MAX_BODY_BYTES:
        raise AppException("Payload too large", 413, "PAYLOAD_TOO_LARGE")
    if not signature_valid(secret, raw_body, headers.get("x-razorpay-signature")):
        logger.warning("Rejected %s webhook: invalid signature (ip=%s)", provider, ip)
        raise AppException("Invalid signature", 401, "INVALID_SIGNATURE")

    try:
        body = json.loads(raw_body.decode("utf-8"))
        if not isinstance(body, dict):
            raise ValueError("not an object")
        fields = parse_razorpay(body)
    except (ValueError, UnicodeDecodeError) as exc:
        # Authentic but unusable: acknowledge so the provider does not retry forever, and leave a trace.
        logger.warning("Authentic %s webhook could not be parsed: %s", provider, exc)
        return {"status": "ignored", "reason": "unparseable"}
    if fields is None:
        return {"status": "ignored", "reason": "event_not_recorded"}

    digest = hashlib.sha256(raw_body).hexdigest()
    event_id = (headers.get("x-razorpay-event-id") or "").strip()[:120] or f"sha256:{digest}"
    if db.query(PaymentEvidence.id).filter(PaymentEvidence.provider == provider,
                                           PaymentEvidence.event_id == event_id).first():
        return {"status": "duplicate"}

    row = PaymentEvidence(source="GATEWAY", provider=provider, event_id=event_id, payload_sha256=digest, **fields)
    try:
        db.add(row)
        db.flush()
    except IntegrityError:                      # a concurrent delivery of the same event won the race
        db.rollback()
        return {"status": "duplicate"}

    payment = _link_to_pending_payment(db, row) if row.evidence_status == "CAPTURED" else None
    log_audit_event(db, user_id=None, action="GATEWAY_EVIDENCE_RECEIVED", entity_name="payment_evidence",
                    entity_id=row.id,
                    new_values={"provider": provider, "event_type": row.event_type, "event_id": event_id,
                                "gateway_payment_id": row.gateway_payment_id, "amount": str(row.amount),
                                "matched_payment_id": str(row.matched_payment_id) if row.matched_payment_id else None,
                                "match_note": row.match_note},
                    ip_address=ip)
    if payment is not None:
        notify_admins(db, "Gateway confirmation received",
                      f"{provider.title()} reports INR {row.amount} captured for reference "
                      f"{payment.transaction_reference}. The payment is still pending - Accounts must verify it.")
    db.commit()
    return {"status": "accepted"}
