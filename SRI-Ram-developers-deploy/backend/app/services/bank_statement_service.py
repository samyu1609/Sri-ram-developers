"""Phase 21 part 3 - bank statement upload and matching (CSV / XLSX, any bank layout).

The bank's format is not fixed, so columns are found by NAME (many common spellings), the header row is found by
scanning the first rows, and credits are recognised from separate Credit/Deposit columns, or from Amount + Cr/Dr.
Only CREDITS (money in) are recorded; debits are counted and skipped.

Each credit becomes a ``payment_evidence`` row (source BANK_STATEMENT, status CAPTURED). It is EVIDENCE ONLY: it never
verifies a payment. A credit is linked to a PENDING payment only when the payment's reference appears in the line
(reference column, or whole inside the narration) AND the amount is exactly equal AND exactly one payment qualifies.

Re-uploading the same or an overlapping statement is safe: every line has a deterministic id, so a line is stored once.
"""
import csv
import hashlib
import io
import re
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Any, Optional

from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException
from backend.app.models.auth import User
from backend.app.models.financial import Payment, PaymentEvidence
from backend.app.services.audit_service import log_audit_event
from backend.app.services.gateway_evidence_service import MIN_SEARCH_REF_LEN, _ref
from backend.app.services.registration_workflow_service import notify_admins

PROVIDER = "bank_statement"
MAX_DATA_ROWS = 5000
TWO_DP = Decimal("0.01")
ALLOWED_EXT = (".csv", ".xlsx")

_ALIASES = {
    "date": ["date", "txn date", "transaction date", "value date", "tran date", "posting date", "post date", "txn dt"],
    "narration": ["narration", "description", "particulars", "transaction remarks", "remarks", "details",
                  "transaction details", "transaction description", "txn description"],
    "reference": ["reference", "reference no", "ref no", "ref number", "utr", "utr no", "utr number", "txn ref",
                  "transaction id", "transaction ref no", "chq ref no", "chq no", "cheque no", "cheque number",
                  "chq ref number", "ref no chq no", "instrument no"],
    "credit": ["credit", "credit amount", "credits", "deposit", "deposits", "deposit amt", "deposit amount", "cr",
               "cr amount", "amount credited", "credit amt"],
    "debit": ["debit", "debit amount", "debits", "withdrawal", "withdrawals", "withdrawal amt", "withdrawal amount",
              "dr", "dr amount", "debit amt"],
    "amount": ["amount", "txn amount", "transaction amount", "amt"],
    "type": ["dr cr", "cr dr", "type", "transaction type", "txn type", "debit credit"],
}
_DATE_FORMATS = ("%d/%m/%Y", "%d-%m-%Y", "%d/%m/%y", "%d-%m-%y", "%d-%b-%Y", "%d %b %Y", "%d-%b-%y", "%d %b %y",
                 "%Y-%m-%d", "%d.%m.%Y", "%d/%m/%Y %H:%M:%S", "%d-%m-%Y %H:%M:%S", "%Y-%m-%d %H:%M:%S", "%d/%b/%Y")
_TOKEN = re.compile(r"[A-Za-z0-9]{10,22}")


def _norm_header(value: Any) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", str(value or "").lower())).strip()


def _find_columns(row: list) -> dict[str, int]:
    cols: dict[str, int] = {}
    for idx, cell in enumerate(row):
        h = _norm_header(cell)
        if not h:
            continue
        for key, names in _ALIASES.items():
            if key not in cols and h in names:
                cols[key] = idx
    return cols


def _header_ok(cols: dict[str, int]) -> bool:
    return "date" in cols and ("credit" in cols or ("amount" in cols and "type" in cols) or "amount" in cols)


def parse_amount(value: Any) -> Optional[Decimal]:
    """Decimal from ``1,23,456.50`` / ``₹ 500`` / ``(500.00)`` / ``500 Cr``. Floats from Excel are taken via str()."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float, Decimal)):
        text = str(value)
    else:
        text = str(value).strip()
    text = re.sub(r"(?i)\b(inr|rs\.?|cr|dr)\b", "", text).replace("₹", "").replace(",", "").strip()
    neg = text.startswith("(") and text.endswith(")")
    text = text.strip("()").strip()
    if not text:
        return None
    try:
        d = Decimal(text)
    except InvalidOperation:
        return None
    if not d.is_finite():
        return None
    return (-d if neg else d).quantize(TWO_DP)


def parse_date(value: Any) -> Optional[date]:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = str(value or "").strip()
    if not text:
        return None
    for fmt in _DATE_FORMATS:         # Indian statements are day-first
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def _tokens(narration: str) -> list[str]:
    out: list[str] = []
    for tok in _TOKEN.findall((narration or "").upper()):
        if sum(c.isdigit() for c in tok) >= 6 and tok not in out:
            out.append(tok)
    return out


# ------------------------------------------------------------------ reading the file
def _read_rows(filename: str, content: bytes) -> list[list]:
    name = (filename or "").lower()
    if name.endswith(".xlsx"):
        if not content.startswith(b"PK"):
            raise AppException("This is not a valid .xlsx file.", 422, "BAD_FILE")
        try:
            from openpyxl import load_workbook
            wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
            ws = wb.worksheets[0]
            rows = []
            for i, row in enumerate(ws.iter_rows(values_only=True)):
                rows.append(list(row))
                if i > MAX_DATA_ROWS + 60:
                    raise AppException(f"The statement has more than {MAX_DATA_ROWS} rows; upload it in parts.", 422, "TOO_MANY_ROWS")
            return rows
        except AppException:
            raise
        except Exception as exc:
            raise AppException("The .xlsx file could not be read.", 422, "BAD_FILE") from exc
    # CSV
    if b"\x00" in content[:2048]:
        raise AppException("This does not look like a CSV text file.", 422, "BAD_FILE")
    for enc in ("utf-8-sig", "cp1252"):
        try:
            text = content.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        text = content.decode("latin-1")
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    rows = []
    for i, row in enumerate(csv.reader(io.StringIO(text), dialect)):
        rows.append(row)
        if i > MAX_DATA_ROWS + 60:
            raise AppException(f"The statement has more than {MAX_DATA_ROWS} rows; upload it in parts.", 422, "TOO_MANY_ROWS")
    return rows


def parse_statement(filename: str, content: bytes) -> dict:
    """-> {"credits": [{date, amount, reference, narration}], "debits_skipped", "invalid_rows"}"""
    rows = _read_rows(filename, content)
    header_idx, cols = None, {}
    for i, row in enumerate(rows[:40]):
        c = _find_columns(row)
        if _header_ok(c):
            header_idx, cols = i, c
            break
    if header_idx is None:
        raise AppException(
            "Could not find the column headings. The statement needs at least a Date column and a Credit/Deposit "
            "(or Amount with Cr/Dr) column.", 422, "HEADER_NOT_FOUND")
    credits, debits, invalid = [], 0, 0
    for row in rows[header_idx + 1:]:
        if not row or all(str(c or "").strip() == "" for c in row):
            continue
        get = lambda k: (row[cols[k]] if k in cols and cols[k] < len(row) else None)  # noqa: E731
        d = parse_date(get("date"))
        if d is None:
            if all(str(get(k) or "").strip() == "" for k in ("credit", "debit", "amount")):
                continue                                   # footer / balance line
            invalid += 1
            continue
        amount, is_credit = None, False
        if "credit" in cols:
            cr = parse_amount(get("credit"))
            dr = parse_amount(get("debit")) if "debit" in cols else None
            if cr is not None and cr > 0:
                amount, is_credit = cr, True
            elif dr is not None and dr > 0:
                debits += 1
                continue
        elif "amount" in cols:
            a = parse_amount(get("amount"))
            kind = (str(get("type") or "") + " " + str(get("amount") or "")).lower()
            if a is not None and a > 0:
                if re.search(r"\b(cr|credit)\b", kind):
                    amount, is_credit = a, True
                elif re.search(r"\b(dr|debit)\b", kind):
                    debits += 1
                    continue
        if not is_credit or amount is None:
            invalid += 1
            continue
        narration = re.sub(r"\s+", " ", str(get("narration") or "")).strip()
        reference = str(get("reference") or "").strip()
        credits.append({"date": d, "amount": amount, "reference": reference, "narration": narration})
    return {"credits": credits, "debits_skipped": debits, "invalid_rows": invalid}


# ------------------------------------------------------------------ ingest + match
def _line_ids(credits: list[dict]) -> list[str]:
    """Deterministic id per line; identical lines inside one file get #1, #2 so none collapse, yet a re-upload dedupes."""
    seen: dict[str, int] = {}
    ids = []
    for c in credits:
        key = f"{c['date'].isoformat()}|{c['amount']}|{(c['reference'] or '').upper()}|{c['narration'].upper()}"
        n = seen.get(key, 0) + 1
        seen[key] = n
        ids.append("stmt:" + hashlib.sha256(f"{key}#{n}".encode()).hexdigest()[:48])
    return ids


def ingest_statement(db: Session, actor: User, filename: str, content: bytes, ip: Optional[str]) -> dict:
    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", (filename or "statement"))[:80]
    if not safe_name.lower().endswith(ALLOWED_EXT):
        raise AppException("Only .csv or .xlsx statements are accepted.", 422, "BAD_FILE_TYPE")
    if not content:
        raise AppException("The file is empty.", 422, "BAD_FILE")
    if len(content) > settings.BANK_STATEMENT_MAX_BYTES:
        raise AppException(f"The file is larger than {settings.BANK_STATEMENT_MAX_BYTES // 1000} KB.", 413, "FILE_TOO_LARGE")

    parsed = parse_statement(safe_name, content)
    credits = parsed["credits"]
    ids = _line_ids(credits)
    existing: set[str] = set()
    for i in range(0, len(ids), 400):
        chunk = ids[i:i + 400]
        existing.update(r[0] for r in db.query(PaymentEvidence.event_id).filter(
            PaymentEvidence.provider == PROVIDER, PaymentEvidence.event_id.in_(chunk)).all())

    pendings = db.query(Payment).filter(Payment.status == "PENDING").all()
    pending_refs = [(p, _ref(p.transaction_reference)) for p in pendings]
    batch_id = uuid.uuid4().hex[:16]
    new_rows, duplicates, matched, unmatched_sample = 0, 0, 0, []
    for line, event_id in zip(credits, ids):
        if event_id in existing:
            duplicates += 1
            continue
        toks = _tokens(line["narration"])
        ref_col = _ref(line["reference"])
        primary = ref_col or (toks[0] if toks else None)
        secondary = next((t for t in toks if t != primary), None)
        search_text = " ".join(x for x in (ref_col or "", line["narration"].upper()) if x)[:400]
        row = PaymentEvidence(
            source="BANK_STATEMENT", provider=PROVIDER, event_id=event_id, event_type="statement.credit",
            evidence_status="CAPTURED", bank_reference=primary, upi_reference=secondary, amount=line["amount"],
            currency="INR", occurred_at=datetime.combine(line["date"], datetime.min.time(), tzinfo=timezone.utc),
            payload_sha256=hashlib.sha256(event_id.encode()).hexdigest(), narration=line["narration"][:200] or None,
            search_text=search_text or None, batch_id=batch_id)
        hits = [p for p, ref in pending_refs if ref and (
            ref in (row.bank_reference, row.upi_reference)
            or (len(ref) >= MIN_SEARCH_REF_LEN and ref in (row.search_text or "")))]
        if len(hits) == 1 and Decimal(hits[0].amount).quantize(TWO_DP) == line["amount"]:
            row.matched_payment_id, row.match_note = hits[0].id, "REFERENCE_AND_AMOUNT_MATCH"
            matched += 1
        elif len(hits) > 1:
            row.match_note = "AMBIGUOUS_REFERENCE"
        elif len(hits) == 1:
            row.match_note = "AMOUNT_MISMATCH"
        else:
            row.match_note = "NO_PENDING_PAYMENT"
            if len(unmatched_sample) < 10:
                unmatched_sample.append({"date": line["date"].isoformat(), "amount": str(line["amount"]),
                                         "reference": primary, "narration": line["narration"][:80]})
        db.add(row)
        new_rows += 1
    db.flush()

    summary = {"batch_id": batch_id, "filename": safe_name, "credits_found": len(credits), "new_evidence": new_rows,
               "duplicates_skipped": duplicates, "debits_skipped": parsed["debits_skipped"],
               "invalid_rows": parsed["invalid_rows"], "matched_pending_payments": matched,
               "unmatched_sample": unmatched_sample}
    log_audit_event(db, user_id=actor.id, action="BANK_STATEMENT_UPLOADED", entity_name="payment_evidence",
                    entity_id=batch_id,
                    new_values={k: v for k, v in summary.items() if k != "unmatched_sample"}
                    | {"file_sha256": hashlib.sha256(content).hexdigest()}, ip_address=ip)
    if matched:
        notify_admins(db, "Bank statement matched payments",
                      f"{matched} pending payment(s) have a matching credit in the uploaded statement. "
                      "They are still pending - Accounts must verify them.")
    db.commit()
    return summary
