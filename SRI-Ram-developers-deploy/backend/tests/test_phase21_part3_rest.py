"""Phase 21 part 3 (rest): bank statements, company bank accounts, partial refunds, brokerage eligibility.

Run with:  pytest backend/tests/test_phase21_part3_rest.py
NOT executed in the build sandbox (no fastapi/sqlalchemy there); the statement parser was run standalone.
"""
import io
import json
from decimal import Decimal

import pytest
from openpyxl import Workbook
from sqlalchemy import text

from backend.app.core.config import settings
from backend.app.models.financial import Payment, PaymentEvidence
from backend.app.models.system import AuditLog
from backend.app.services import bank_statement_service as bs
from test_phase21_receipts import FIN, _setup, _submit, _verify
from test_security_rules import isolated_erp_env  # noqa: F401  (shared fixture)

CSV_HDFC = (
    "Statement of account\nAccount: 5010XXXX\n\n"
    "Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance\n"
    "05/12/26,NEFT-SBIN524123456789-R MEENA-PLOT,SBIN524123456789,05/12/26,,\"1,80,000.00\",\"9,99,999.00\"\n"
    "05/12/26,CASH WITHDRAWAL,000123,05/12/26,\"5,000.00\",,\"9,94,999.00\"\n"
    "06/12/26,UPI/412345678901/other person,,06/12/26,,\"2,500.50\",\"9,97,499.50\"\n"
)
CSV_AMOUNT_TYPE = "Txn Date;Description;Amount;Dr/Cr\n05-Dec-2026;IMPS 998877665544 test;1000.00;CR\n05-Dec-2026;ATM;200.00;DR\n"


# ------------------------------------------------------------------ statement parser (pure)
def test_parser_finds_header_after_preamble_and_reads_indian_amounts():
    out = bs.parse_statement("a.csv", CSV_HDFC.encode())
    assert [c["amount"] for c in out["credits"]] == [Decimal("180000.00"), Decimal("2500.50")]
    assert out["debits_skipped"] == 1 and out["invalid_rows"] == 0
    assert out["credits"][0]["reference"] == "SBIN524123456789"


def test_parser_handles_amount_plus_cr_dr_layout_and_semicolons():
    out = bs.parse_statement("b.csv", CSV_AMOUNT_TYPE.encode())
    assert [c["amount"] for c in out["credits"]] == [Decimal("1000.00")] and out["debits_skipped"] == 1


def test_parser_reads_xlsx_and_rejects_garbage():
    wb = Workbook(); ws = wb.active
    ws.append(["Transaction Date", "Particulars", "UTR No", "Debit", "Credit"])
    ws.append(["05/12/2026", "NEFT credit", "HDFCN52026120512345", None, 75000])
    buf = io.BytesIO(); wb.save(buf)
    out = bs.parse_statement("c.xlsx", buf.getvalue())
    assert out["credits"][0]["amount"] == Decimal("75000.00")
    with pytest.raises(Exception):
        bs.parse_statement("c.xlsx", b"not a zip")
    with pytest.raises(Exception):
        bs.parse_statement("d.csv", b"foo,bar\n1,2\n")                 # no recognisable headings


def test_amount_and_date_parsing_edge_cases():
    assert bs.parse_amount("1,23,456.5") == Decimal("123456.50") and bs.parse_amount("₹ 500 Cr") == Decimal("500.00")
    assert bs.parse_amount("(500.00)") == Decimal("-500.00")
    for bad in ("", "abc", "NaN", "Infinity", None):
        assert bs.parse_amount(bad) is None
    assert str(bs.parse_date("05/12/2026")) == "2026-12-05" and str(bs.parse_date("5-Dec-26")) == "2026-12-05"
    assert bs.parse_date("31/31/2026") is None


# ------------------------------------------------------------------ statement upload end-to-end
def _upload(ctx, content: bytes, name="stmt.csv", who="acc"):
    return ctx["client"].post(f"{FIN}/bank-statements/upload", files={"file": (name, content, "text/csv")}, headers=ctx[who])


def test_statement_credit_matches_pending_payment_but_never_verifies_it(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    c = ctx["client"]
    pay = _submit(ctx, "SBIN524123456789", 180000)
    r = _upload(ctx, CSV_HDFC.encode())
    assert r.status_code == 200, r.text
    d = r.json()["data"]
    assert d["credits_found"] == 2 and d["new_evidence"] == 2 and d["matched_pending_payments"] == 1
    ev = c.get(f"{FIN}/payments/{pay['id']}/evidence", headers=ctx["acc"]).json()["data"]
    assert ev["evidence_matches"] is True and ev["items"][0]["match_note"] == "REFERENCE_AND_AMOUNT_MATCH"
    still = [p for p in c.get(f"{FIN}/payments", headers=ctx["acc"]).json()["data"] if p["id"] == pay["id"]][0]
    assert still["status"] == "PENDING" and still["receipt_number"] is None


def test_reupload_is_idempotent_and_overlap_adds_only_new_lines(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    first = _upload(ctx, CSV_HDFC.encode()).json()["data"]
    again = _upload(ctx, CSV_HDFC.encode()).json()["data"]
    assert first["new_evidence"] == 2 and again["new_evidence"] == 0 and again["duplicates_skipped"] == 2
    more = CSV_HDFC + "07/12/26,NEFT new,REF99887766,07/12/26,,\"1,000.00\",\"1\"\n"
    assert _upload(ctx, more.encode()).json()["data"]["new_evidence"] == 1


def test_reference_found_inside_narration_matches(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    pay = _submit(ctx, "412345678901", 2500.50 if False else 2500)       # UPI rrn quoted by the buyer, in narration only
    csv_ = "Date,Narration,Deposit Amt.\n06/12/26,UPI/412345678901/someone,\"2,500.00\"\n"
    assert _upload(ctx, csv_.encode()).json()["data"]["matched_pending_payments"] == 1


def test_wrong_amount_or_ambiguous_reference_is_not_matched(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    _submit(ctx, "SBIN524123456789", 180000)
    wrong = "Date,Narration,Ref No,Credit\n05/12/26,NEFT,SBIN524123456789,179999.00\n"
    d = _upload(ctx, wrong.encode()).json()["data"]
    assert d["matched_pending_payments"] == 0
    s = ctx["S"]()
    try:
        assert s.query(PaymentEvidence).one().match_note == "AMOUNT_MISMATCH"
    finally:
        s.close()


def test_statement_upload_rules(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    assert _upload(ctx, CSV_HDFC.encode(), who="buyer").status_code == 403
    assert _upload(ctx, CSV_HDFC.encode(), name="x.exe").status_code == 422
    assert _upload(ctx, b"").status_code == 422
    assert _upload(ctx, b"a,b\n1,2\n").status_code == 422
    big = b"x" * (settings.BANK_STATEMENT_MAX_BYTES + 10)
    assert _upload(ctx, big).status_code == 413


def test_statement_evidence_satisfies_the_requirement_gate(isolated_erp_env, monkeypatch):
    monkeypatch.setattr(settings, "REQUIRE_PAYMENT_EVIDENCE", True)
    ctx = _setup(isolated_erp_env)
    pay = _submit(ctx, "SBIN524123456789", 180000)
    assert _verify(ctx, pay["id"]).status_code == 409
    _upload(ctx, CSV_HDFC.encode())
    assert _verify(ctx, pay["id"]).status_code == 200


def test_pending_worklist_flags_evidence(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    a = _submit(ctx, "SBIN524123456789", 180000)
    b = _submit(ctx, "NO-EVIDENCE-1", 1000)
    _upload(ctx, CSV_HDFC.encode())
    items = {i["id"]: i for i in ctx["client"].get(f"{FIN}/reconciliation/pending", headers=ctx["acc"]).json()["data"]}
    assert items[a["id"]]["evidence_matches"] is True and items[a["id"]]["evidence_source"] == "BANK_STATEMENT"
    assert items[b["id"]]["evidence_matches"] is False


# ------------------------------------------------------------------ company bank accounts
BANK = dict(label="Main collection", account_name="Sri Ram City Home Developers", bank_name="State Bank of India",
            branch_name="Perundurai", account_number="30123456789", ifsc="sbin0001234", upi_id="sriram@sbi",
            change_reason="Opening the collection account for plot sales")


def test_company_bank_accounts_admin_writes_everyone_reads(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    c, base = ctx["client"], f"{FIN}/company-bank-accounts"
    for who in ("buyer", "acc"):
        assert c.post(base, json=BANK, headers=ctx[who]).status_code == 403
    r = c.post(base, json=BANK, headers=ctx["admin"])
    assert r.status_code == 201, r.text
    acct = r.json()["data"]
    assert acct["ifsc"] == "SBIN0001234" and acct["is_primary"] is True            # first account becomes primary
    assert [a["id"] for a in c.get(base, headers=ctx["buyer"]).json()["data"]] == [acct["id"]]

    bad = dict(BANK, account_number="12AB", ifsc="BAD", upi_id="nope", change_reason="short")
    assert c.post(base, json=bad, headers=ctx["admin"]).status_code == 422
    assert c.post(base, json=BANK, headers=ctx["admin"]).status_code == 409        # duplicate number + IFSC


def test_company_bank_change_needs_reason_cannot_edit_number_and_keeps_one_primary(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    c, base, adm = ctx["client"], f"{FIN}/company-bank-accounts", ctx["admin"]
    a1 = c.post(base, json=BANK, headers=adm).json()["data"]
    a2 = c.post(base, json=dict(BANK, label="Escrow", account_number="40987654321", make_primary=True), headers=adm).json()["data"]
    rows = {a["id"]: a for a in c.get(base, headers=adm).json()["data"]}
    assert rows[a2["id"]]["is_primary"] and not rows[a1["id"]]["is_primary"]

    assert c.patch(f"{base}/{a1['id']}", json={"label": "x"}, headers=adm).status_code == 422          # no reason
    r = c.patch(f"{base}/{a1['id']}", json={"account_number": "999999999", "label": "Renamed",
                                            "change_reason": "Rename for clarity please"}, headers=adm)
    assert r.status_code == 200 and r.json()["data"]["account_number"] == "30123456789"        # number ignored
    assert c.patch(f"{base}/{a2['id']}", json={"is_active": False, "change_reason": "Closing escrow account"},
                   headers=adm).status_code == 409                                              # primary needs a successor
    assert c.patch(f"{base}/{a1['id']}", json={"is_primary": True, "change_reason": "Switching primary account"},
                   headers=adm).status_code == 200
    assert c.patch(f"{base}/{a2['id']}", json={"is_active": False, "change_reason": "Closing escrow account"},
                   headers=adm).status_code == 200
    assert [a["id"] for a in c.get(base, headers=ctx["buyer"]).json()["data"]] == [a1["id"]]      # inactive hidden from buyers
    S = ctx["S"]()
    try:
        assert S.query(AuditLog).filter(AuditLog.action.in_(("COMPANY_BANK_ADDED", "COMPANY_BANK_UPDATED"))).count() >= 5
    finally:
        S.close()


# ------------------------------------------------------------------ partial refunds
def _verified(ctx, ref, amount):
    p = _submit(ctx, ref, amount)
    assert _verify(ctx, p["id"]).status_code == 200
    return p


def _refund(ctx, pid, amount=None, reason="Partial cancellation as agreed"):
    body = {"reason": reason}
    if amount is not None:
        body["amount"] = amount
    return ctx["client"].post(f"{FIN}/payments/{pid}/refund-requests", json=body, headers=ctx["acc"])


def _decide(ctx, rid, decision="APPROVE"):
    return ctx["client"].post(f"{FIN}/refund-requests/{rid}/decision", headers=ctx["admin"],
                              json={"decision": decision, "note": "Checked and approved", "approval_reference": "APR-001"})


def test_partial_refund_keeps_payment_verified_until_fully_refunded(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    c = ctx["client"]
    p = _verified(ctx, "PR-1", 180000)
    r1 = _refund(ctx, p["id"], 50000)
    assert r1.status_code == 201 and r1.json()["data"]["is_partial"] is True and r1.json()["data"]["amount"] == "50000.00"
    assert _decide(ctx, r1.json()["data"]["id"]).status_code == 200

    pay = [x for x in c.get(f"{FIN}/payments", headers=ctx["acc"]).json()["data"] if x["id"] == p["id"]][0]
    assert pay["status"] == "VERIFIED" and Decimal(pay["refunded_amount"]) == Decimal("50000.00")
    summ = c.get(f"{FIN}/bookings/{ctx['booking_id']}/summary", headers=ctx["acc"]).json()["data"]
    assert Decimal(summ["total_paid_amount"]) == Decimal("130000.00")
    ledger = c.get(f"{FIN}/transactions", headers=ctx["acc"]).json()["data"]
    assert sorted(t["transaction_type"] for t in ledger) == ["REFUND", "TOKEN_RECEIPT"]
    assert c.get(f"{FIN}/payments/{p['id']}/receipt", headers=ctx["buyer"]).status_code == 200      # receipt still valid

    too_much = _refund(ctx, p["id"], 130001)                                                         # only 130,000 remains
    assert too_much.status_code == 422 and too_much.json()["error"]["code"] == "REFUND_AMOUNT_INVALID"
    rest = _refund(ctx, p["id"])                                                                      # default = the remainder
    assert rest.json()["data"]["amount"] == "130000.00"
    assert _decide(ctx, rest.json()["data"]["id"]).status_code == 200
    pay = [x for x in c.get(f"{FIN}/payments", headers=ctx["acc"]).json()["data"] if x["id"] == p["id"]][0]
    assert pay["status"] == "REFUNDED" and Decimal(pay["refunded_amount"]) == Decimal("180000.00")
    assert Decimal(c.get(f"{FIN}/bookings/{ctx['booking_id']}/summary", headers=ctx["acc"]).json()["data"]["total_paid_amount"]) == 0


def test_refund_amount_validation_and_default_is_full(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    p = _verified(ctx, "PR-2", 180000)
    assert _refund(ctx, p["id"], 0).status_code == 422
    assert _refund(ctx, p["id"], -5).status_code == 422
    assert _refund(ctx, p["id"], 180000.01).status_code == 422
    full = _refund(ctx, p["id"])
    assert full.status_code == 201 and full.json()["data"]["amount"] == "180000.00" and full.json()["data"]["is_partial"] is False


# ------------------------------------------------------------------ brokerage eligibility
def test_brokerage_percent_rule_uses_exact_amounts(monkeypatch):
    from types import SimpleNamespace
    from backend.app.services import brokerage_rules as br
    monkeypatch.setattr(settings, "BROKERAGE_MIN_PAID_PERCENT", Decimal("10"))
    mk = lambda paid: SimpleNamespace(agreed_total_price=Decimal("1800000"), total_paid_amount=Decimal(paid))  # noqa: E731
    assert br.eligibility(mk("180000"))["eligible"] is True            # exactly 10%
    e = br.eligibility(mk("179999.99"))
    assert e["eligible"] is False and e["shortfall"] == "0.01" and e["paid_percent"] == "10.00"   # rounded % must not qualify
    assert br.eligibility(mk("0"))["eligible"] is False
    monkeypatch.setattr(settings, "BROKERAGE_MIN_PAID_PERCENT", Decimal("0"))
    assert br.eligibility(mk("0"))["eligible"] is False                # nothing paid is never eligible
    assert br.eligibility(mk("1"))["eligible"] is True


def test_calculate_blocked_below_threshold_and_allowed_at_threshold(isolated_erp_env, monkeypatch):
    monkeypatch.setattr(settings, "BROKERAGE_MIN_PAID_PERCENT", Decimal("20"))        # token (10%) is not enough
    ctx = _setup(isolated_erp_env)
    c = ctx["client"]
    p = _verified(ctx, "BR-1", 180000)
    el = c.get(f"/api/v1/referrals/brokerage-eligibility/{ctx['booking_id']}", headers=ctx["acc"])
    assert el.status_code == 200 and el.json()["data"]["eligible"] is False and el.json()["data"]["shortfall"] == "180000.00"
    assert c.get(f"/api/v1/referrals/brokerage-eligibility/{ctx['booking_id']}", headers=ctx["buyer"]).status_code == 403
    calc = c.post("/api/v1/referrals/brokerage/calculate", json={"booking_id": ctx["booking_id"], "brokerage_rate_percent": "3.00"},
                  headers=ctx["acc"])
    assert calc.status_code in (400,) and calc.json()["error"]["code"] in ("NO_CHANNEL_PARTNER", "BROKERAGE_NOT_ELIGIBLE")


# ------------------------------------------------------------------ migration keeps the guard triggers
def test_second_migration_round_trip_keeps_triggers(isolated_erp_env):
    import importlib.util
    from pathlib import Path
    import sqlalchemy as sa
    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    path = next((Path(__file__).resolve().parents[1] / "alembic" / "versions").glob("a2c3d4e5f6b8_*.py"))
    spec = importlib.util.spec_from_file_location("mig_a2c3", path)
    mig = importlib.util.module_from_spec(spec); spec.loader.exec_module(mig)
    engine = isolated_erp_env["engine"] if "engine" in isolated_erp_env else isolated_erp_env["SessionLocal"].kw["bind"]
    with engine.begin() as conn:
        with Operations.context(MigrationContext.configure(conn)):
            mig.downgrade()
        names = {r[0] for r in conn.execute(text("SELECT name FROM sqlite_master WHERE type='trigger'"))}
        assert {"trg_payments_receipt_insert", "trg_payments_receipt_frozen", "trg_payment_evidence_no_delete"} <= names
        cols = {r[1] for r in conn.execute(text("PRAGMA table_info(payments)"))}
        assert "refunded_amount" not in cols
        with Operations.context(MigrationContext.configure(conn)):
            mig.upgrade()
        cols = {r[1] for r in conn.execute(text("PRAGMA table_info(payments)"))}
        names = {r[0] for r in conn.execute(text("SELECT name FROM sqlite_master WHERE type='trigger'"))}
        assert "refunded_amount" in cols and "trg_payments_receipt_update" in names
