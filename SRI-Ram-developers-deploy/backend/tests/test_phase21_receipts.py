"""Phase 21 part 2: receipts exist only after verification; server-side receipt PDF; migration of old data.

NOT EXECUTED in the build sandbox (no fastapi / sqlalchemy / pytest there). Written to run with:
    pytest backend/tests/test_phase21_receipts.py
The PDF renderer itself (backend/app/services/receipt_pdf.py) WAS executed standalone in the build sandbox.
"""
import importlib.util
import re
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

import pytest
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from backend.app.models.system import AuditLog, Notification
from backend.app.services import receipt_pdf
from backend.app.services.receipt_service import next_receipt_number
from test_security_rules import isolated_erp_env  # noqa: F401  (shared fixture)

FIN = "/api/v1/financial"
RECEIPT_RE = re.compile(r"^SRC-RCPT-\d{4}-\d{6}$")


# ------------------------------------------------------------------ pure PDF renderer
def _sample(**over):
    base = dict(receipt_number="SRC-RCPT-2026-000001", status="VERIFIED", issued_on="06 Dec 2026", company_name="Sri Ram",
                buyer_name="A & B <Test>", buyer_code="1001", plot_number="K-102", layout_name="Enclave",
                booking_number="BK-1", payment_stage="TOKEN_ADVANCE", payment_method="UPI", transaction_reference="UTR1234",
                amount=Decimal("180000.00"), agreed_total=Decimal("1800000.00"), paid_after=Decimal("180000.00"),
                balance_after=Decimal("1620000.00"), verified_by="Accounts", verified_at="06 Dec 2026 10:00 UTC")
    base.update(over)
    return base


def test_format_inr_uses_decimal_and_indian_grouping():
    assert receipt_pdf.format_inr("1620000") == "INR 16,20,000.00"
    assert receipt_pdf.format_inr(Decimal("999")) == "INR 999.00"
    assert receipt_pdf.format_inr(Decimal("1000")) == "INR 1,000.00"
    assert receipt_pdf.format_inr(Decimal("180000.005")) == "INR 1,80,000.01"      # ROUND_HALF_UP, no float drift
    assert receipt_pdf.format_inr(Decimal("12345678.9")) == "INR 1,23,45,678.90"


def test_pdf_renders_for_verified_and_refunded_and_refuses_everything_else():
    assert receipt_pdf.build_receipt_pdf(_sample()).startswith(b"%PDF-")
    assert receipt_pdf.build_receipt_pdf(_sample(status="REFUNDED")).startswith(b"%PDF-")
    for bad in (_sample(status="PENDING"), _sample(status="REJECTED"), _sample(receipt_number=None), _sample(receipt_number=" ")):
        with pytest.raises(receipt_pdf.ReceiptNotIssuable):
            receipt_pdf.build_receipt_pdf(bad)


# ------------------------------------------------------------------ number allocation
def test_receipt_numbers_are_sequential_and_a_rollback_leaves_no_gap(isolated_erp_env):
    S = isolated_erp_env["SessionLocal"]()
    try:
        a = next_receipt_number(S); S.commit()
        b = next_receipt_number(S); S.rollback()          # a verification that failed and rolled back
        c = next_receipt_number(S); S.commit()
        assert RECEIPT_RE.match(a) and a.endswith("-000001")
        assert c == b and c.endswith("-000002")            # the rolled-back number is re-used: gapless
    finally:
        S.close()


# ------------------------------------------------------------------ end-to-end through the API
def _setup(env):
    client, admin = env["client"], env["admin_headers"]
    _, plot = env["seed_plot"]("RC1", "Plot-R1")                       # 1200 x 1500 = 1,800,000.00
    buyer_id, buyer = env["create_user"]("rcbuyer@sriramcity.com", "R. Meena", "9842300010")
    _, other = env["create_user"]("rcother@sriramcity.com", "Other Buyer", "9842300012")
    _, acc = env["create_user"]("rcacc@sriramcity.com", "Accounts Officer", "9842300011", "ACCOUNTS")
    assert client.post("/api/v1/membership/buyers", json={
        "full_name": "R. Meena", "father_or_spouse_name": "Ramesh", "mobile_number": "9842300010",
        "address": "Perundurai", "aadhaar_number": "333344445555"}, headers=buyer).status_code == 201
    blk = client.post("/api/v1/land-allocation/block", json={"plot_id": plot["id"], "hold_hours": 48}, headers=buyer)
    assert blk.status_code == 201, blk.text
    return dict(client=client, admin=admin, buyer=buyer, buyer_id=buyer_id, other=other, acc=acc,
                booking_id=blk.json()["data"]["id"], S=env["SessionLocal"])


def _submit(ctx, ref, amount, stage="TOKEN_ADVANCE"):
    r = ctx["client"].post(f"{FIN}/payments", json={
        "booking_id": ctx["booking_id"], "payment_stage": stage, "amount": amount,
        "payment_method": "NEFT", "transaction_reference": ref}, headers=ctx["buyer"])
    assert r.status_code == 201, r.text
    return r.json()["data"]


def _verify(ctx, pid, status="VERIFIED"):
    return ctx["client"].patch(f"{FIN}/payments/{pid}/verify", params={"status_update": status}, headers=ctx["acc"])


def _raw(ctx, sql, **params):
    S = ctx["S"]()
    try:
        S.execute(text(sql), params); S.commit()
    finally:
        S.close()


def test_receipt_is_issued_only_after_verification(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    c = ctx["client"]

    # 1. submission: pending, NO receipt number, no receipt available
    p1 = _submit(ctx, "NEFT-RC-0001", 180000)
    assert p1["status"] == "PENDING" and p1["receipt_number"] is None and p1["receipt_available"] is False
    for who in ("buyer", "acc", "admin"):
        r = c.get(f"{FIN}/payments/{p1['id']}/receipt", headers=ctx[who])
        assert r.status_code == 409 and r.json()["error"]["code"] == "RECEIPT_NOT_ISSUED"
    assert c.get(f"{FIN}/transactions", headers=ctx["buyer"]).json()["data"] == []          # nothing in the ledger yet

    # 2. database backstop: a number cannot be written onto a pending payment
    with pytest.raises(DBAPIError):
        _raw(ctx, "UPDATE payments SET receipt_number = 'SRC-RCPT-2026-999999' WHERE id = :i", i=p1["id"].replace("-", ""))

    # 3. a rejected payment never gets one
    p_bad = _submit(ctx, "NEFT-RC-BAD", 1000)
    rej = _verify(ctx, p_bad["id"], "REJECTED")
    assert rej.status_code == 200 and rej.json()["data"]["receipt_number"] is None
    assert c.get(f"{FIN}/payments/{p_bad['id']}/receipt", headers=ctx["buyer"]).status_code == 409

    # 4. verification issues the number, writes the ledger row and notifies the customer - atomically
    v1 = _verify(ctx, p1["id"])
    assert v1.status_code == 200, v1.text
    d1 = v1.json()["data"]
    assert RECEIPT_RE.match(d1["receipt_number"]) and d1["receipt_number"].endswith("-000001")
    assert d1["receipt_available"] is True and d1["status"] == "VERIFIED"
    ledger = c.get(f"{FIN}/transactions", headers=ctx["buyer"]).json()["data"]
    assert [row["receipt_number"] for row in ledger] == [d1["receipt_number"]]
    S = ctx["S"]()
    try:
        titles = [n.title for n in S.query(Notification).filter(Notification.user_id == uuid.UUID(str(ctx["buyer_id"]))).all()]
        assert "Payment verified - receipt issued" in titles
    finally:
        S.close()

    # 5. verifying again fails and the number does not change; the next payment gets the next number
    assert _verify(ctx, p1["id"]).status_code == 409
    p2 = _submit(ctx, "NEFT-RC-0002", 360000, "SALE_AGREEMENT_30")
    d2 = _verify(ctx, p2["id"]).json()["data"]
    assert d2["receipt_number"].endswith("-000002")                      # the rejected payment did not use a number

    # 6. an issued number can never be changed (database trigger)
    with pytest.raises(DBAPIError):
        _raw(ctx, "UPDATE payments SET receipt_number = 'SRC-RCPT-2026-777777' WHERE id = :i", i=p1["id"].replace("-", ""))
    with pytest.raises(DBAPIError):
        _raw(ctx, "UPDATE payments SET receipt_number = NULL WHERE id = :i", i=p1["id"].replace("-", ""))

    # 7. PDF: owner and Accounts/Admin yes, another customer no, anonymous no
    ok = c.get(f"{FIN}/payments/{p1['id']}/receipt", headers=ctx["buyer"])
    assert ok.status_code == 200 and ok.headers["content-type"].startswith("application/pdf")
    assert ok.content.startswith(b"%PDF-") and d1["receipt_number"] in ok.headers["content-disposition"]
    assert ok.headers["content-disposition"].startswith("attachment")
    assert "no-store" in ok.headers["cache-control"]
    inline = c.get(f"{FIN}/payments/{p1['id']}/receipt", params={"disposition": "inline"}, headers=ctx["acc"])
    assert inline.status_code == 200 and inline.headers["content-disposition"].startswith("inline")
    assert c.get(f"{FIN}/payments/{p1['id']}/receipt", headers=ctx["other"]).status_code == 403
    assert c.get(f"{FIN}/payments/{p1['id']}/receipt").status_code in (401, 403)
    assert c.get(f"{FIN}/payments/{p1['id']}/receipt", params={"disposition": "../x"}, headers=ctx["buyer"]).status_code == 422
    S = ctx["S"]()
    try:
        assert S.query(AuditLog).filter_by(action="RECEIPT_DOWNLOAD").count() == 2          # the two successful downloads
    finally:
        S.close()

    # 8. after an approved refund the number is kept, the PDF is still available and says so
    req = c.post(f"{FIN}/payments/{p1['id']}/refund-requests", json={"reason": "Customer withdrew from the booking"}, headers=ctx["acc"])
    assert req.status_code == 201, req.text
    dec = c.post(f"{FIN}/refund-requests/{req.json()['data']['id']}/decision",
                 json={"decision": "APPROVE", "note": "approved by management", "approval_reference": "MGMT-0001"},
                 headers=ctx["admin"])
    assert dec.status_code == 200, dec.text
    after = c.get(f"{FIN}/payments", params={"booking_id": ctx["booking_id"]}, headers=ctx["buyer"]).json()["data"]
    refunded = next(p for p in after if p["id"] == p1["id"])
    assert refunded["status"] == "REFUNDED" and refunded["receipt_number"] == d1["receipt_number"] and refunded["receipt_available"] is True
    assert c.get(f"{FIN}/payments/{p1['id']}/receipt", headers=ctx["buyer"]).status_code == 200


# ------------------------------------------------------------------ migration of pre-existing data
def _load_migration():
    path = Path(__file__).resolve().parents[1] / "alembic" / "versions" / "e5f6a7b8c9d0_phase21_receipt_after_verification.py"
    spec = importlib.util.spec_from_file_location("phase21_receipt_migration", path)
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    return module


def test_migration_preserves_old_numbers_and_never_touches_verified_receipts():
    engine = sa.create_engine("sqlite://")
    mig = _load_migration()
    with engine.begin() as cx:
        cx.execute(text("CREATE TABLE payments (id TEXT PRIMARY KEY, status VARCHAR(30) NOT NULL, receipt_number VARCHAR(60) NOT NULL)"))
        cx.execute(text("CREATE UNIQUE INDEX ix_payments_receipt_number ON payments (receipt_number)"))
        for pid, st, rn in (("p1", "PENDING", "OLD-P"), ("p2", "REJECTED", "OLD-R"), ("p3", "VERIFIED", "OLD-V"), ("p4", "REFUNDED", "OLD-F")):
            cx.execute(text("INSERT INTO payments VALUES (:i,:s,:r)"), {"i": pid, "s": st, "r": rn})
        with Operations.context(MigrationContext.configure(cx)):
            mig.upgrade()
        rows = {r[0]: (r[1], r[2]) for r in cx.execute(text("SELECT id, receipt_number, withdrawn_provisional_ref FROM payments"))}
        assert rows["p1"] == (None, "OLD-P") and rows["p2"] == (None, "OLD-R")          # moved, not lost
        assert rows["p3"] == ("OLD-V", None) and rows["p4"] == ("OLD-F", None)          # untouched
        # several NULLs are allowed by the unique index
        cx.execute(text("INSERT INTO payments (id,status,receipt_number) VALUES ('p5','PENDING',NULL)"))
        cx.execute(text("INSERT INTO payments (id,status,receipt_number) VALUES ('p6','PENDING',NULL)"))
    for sql in ("UPDATE payments SET receipt_number = 'X' WHERE id = 'p1'",              # number on a pending payment
                "UPDATE payments SET receipt_number = 'X' WHERE id = 'p3'",              # change an issued number
                "INSERT INTO payments (id,status,receipt_number) VALUES ('p7','PENDING','Y')"):
        with pytest.raises(DBAPIError):
            with engine.begin() as cx:
                cx.execute(text(sql))
    with engine.begin() as cx:                                                           # status + number together is what verification does
        cx.execute(text("UPDATE payments SET status='VERIFIED', receipt_number='NEW-1' WHERE id='p1'"))
        with Operations.context(MigrationContext.configure(cx)):
            mig.downgrade()
        rows = {r[0]: r[1] for r in cx.execute(text("SELECT id, receipt_number FROM payments"))}
        assert rows["p2"] == "OLD-R" and rows["p1"] == "NEW-1" and rows["p3"] == "OLD-V"
        assert "withdrawn_provisional_ref" not in [c["name"] for c in sa.inspect(cx).get_columns("payments")]
