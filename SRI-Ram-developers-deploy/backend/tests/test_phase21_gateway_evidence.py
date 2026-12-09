"""Phase 21 part 3: Razorpay callbacks are EVIDENCE for Accounts - they never verify a payment.

Run with:  pytest backend/tests/test_phase21_gateway_evidence.py
"""
import hashlib
import hmac
import json
import re
import uuid
from decimal import Decimal
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from backend.app.core.config import settings
from backend.app.models.financial import Payment, PaymentEvidence
from backend.app.models.system import AuditLog
from backend.app.services import gateway_evidence_service as svc
from test_phase21_receipts import FIN, _setup, _submit, _verify
from test_security_rules import isolated_erp_env  # noqa: F401  (shared fixture)

SECRET = "whsec_test_secret_0123456789"
HOOK = f"{FIN}/gateway/webhook/razorpay"


def _sign(raw: bytes, secret: str = SECRET) -> str:
    return hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()


def _event(pay_id="pay_TestAbc123", paise=18000000, event="payment.captured", rrn="412345678901", **extra):
    entity = {"id": pay_id, "amount": paise, "currency": "INR", "status": "captured", "method": "upi",
              "order_id": "order_X1", "email": "buyer@example.com", "contact": "+919842300010",
              "acquirer_data": {"rrn": rrn, "upi_transaction_id": "UPITXN9"}, "created_at": 1767690000}
    entity.update(extra)
    return {"entity": "event", "event": event, "payload": {"payment": {"entity": entity}}, "created_at": 1767690010}


def _post(client, body, *, event_id="evt_1", secret=SECRET, signature=None):
    raw = json.dumps(body, separators=(",", ":")).encode()
    headers = {"x-razorpay-signature": signature if signature is not None else _sign(raw, secret),
               "x-razorpay-event-id": event_id, "content-type": "application/json"}
    return client.post(HOOK, content=raw, headers=headers)


@pytest.fixture(autouse=True)
def _gateway_on(monkeypatch):
    monkeypatch.setattr(settings, "GATEWAY_WEBHOOK_SECRETS", json.dumps({"razorpay": SECRET}))
    monkeypatch.setattr(settings, "REQUIRE_PAYMENT_EVIDENCE", False)


# ------------------------------------------------------------------ pure functions
def test_signature_is_hmac_sha256_over_the_raw_bytes():
    raw = b'{"a": 1,  "b":2}'                      # odd spacing must matter: bytes, not parsed JSON
    assert svc.signature_valid(SECRET, raw, _sign(raw))
    assert svc.signature_valid(SECRET, raw, _sign(raw).upper())
    assert not svc.signature_valid(SECRET, raw, _sign(b'{"a":1,"b":2}'))
    assert not svc.signature_valid(SECRET, raw, None)
    assert not svc.signature_valid("", raw, _sign(raw, ""))
    assert not svc.signature_valid("other-secret-value", raw, _sign(raw))


def test_amounts_are_whole_paise_converted_with_decimal():
    assert svc._paise_to_inr(18000000) == Decimal("180000.00")
    assert svc._paise_to_inr("101") == Decimal("1.01")
    for bad in (0, -5, 10.5, "10.5", None, True, [1]):
        with pytest.raises(ValueError):
            svc._paise_to_inr(bad)


def test_parse_razorpay_keeps_references_and_drops_personal_data():
    f = svc.parse_razorpay(_event())
    assert f["evidence_status"] == "CAPTURED" and f["amount"] == Decimal("180000.00")
    assert (f["gateway_payment_id"], f["bank_reference"], f["upi_reference"]) == ("PAY_TESTABC123", "412345678901", "UPITXN9")
    assert not any("buyer@example.com" in str(v) or "9842300010" in str(v) for v in f.values())
    assert svc.parse_razorpay({"event": "order.paid", "payload": {}}) is None      # unrecorded event type
    with pytest.raises(ValueError):
        svc.parse_razorpay(_event(pay_id=None))


def test_config_rejects_malformed_gateway_secrets():
    from pydantic import ValidationError
    from backend.app.core.config import Settings
    with pytest.raises(ValidationError):
        Settings(GATEWAY_WEBHOOK_SECRETS="not-json")
    with pytest.raises(ValidationError):
        Settings(GATEWAY_WEBHOOK_SECRETS='["razorpay"]')
    assert Settings(GATEWAY_WEBHOOK_SECRETS='{"razorpay": "x"}').GATEWAY_WEBHOOK_SECRETS


# ------------------------------------------------------------------ webhook intake
def test_webhook_authentication_and_provider_gate(isolated_erp_env):
    c, S = isolated_erp_env["client"], isolated_erp_env["SessionLocal"]
    body = _event()
    assert _post(c, body, signature="0" * 64).status_code == 401
    assert _post(c, body, signature="").status_code == 401
    assert _post(c, body, secret="wrong-secret-wrong-secret").status_code == 401
    assert c.post(f"{FIN}/gateway/webhook/unknownpay", content=b"{}", headers={}).status_code == 404
    s = S()
    try:
        assert s.query(PaymentEvidence).count() == 0                # nothing is written before the signature is proven
    finally:
        s.close()


def test_webhook_disabled_when_no_secret_configured(isolated_erp_env, monkeypatch):
    monkeypatch.setattr(settings, "GATEWAY_WEBHOOK_SECRETS", "")
    assert _post(isolated_erp_env["client"], _event()).status_code == 404


def test_captured_callback_is_evidence_only_and_matches_exactly(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    c = ctx["client"]
    pay = _submit(ctx, "pay_TestAbc123", 180000)                     # buyer quotes the Razorpay payment id
    r = _post(c, _event())
    assert r.status_code == 200 and r.json()["status"] == "accepted"

    # EVIDENCE ONLY: still pending, no receipt, nothing in the ledger, balance untouched
    after = [p for p in c.get(f"{FIN}/payments", headers=ctx["acc"]).json()["data"] if p["id"] == pay["id"]][0]
    assert after["status"] == "PENDING" and after["receipt_number"] is None
    assert c.get(f"{FIN}/transactions", headers=ctx["acc"]).json()["data"] == []

    ev = c.get(f"{FIN}/payments/{pay['id']}/evidence", headers=ctx["acc"]).json()["data"]
    assert ev["evidence_matches"] is True and len(ev["items"]) == 1
    assert ev["items"][0]["match_note"] == "REFERENCE_AND_AMOUNT_MATCH" and ev["items"][0]["amount"] == "180000.00"
    assert ev["items"][0]["matched_payment_id"] == pay["id"]

    s = ctx["S"]()
    try:
        row = s.query(PaymentEvidence).one()
        assert row.bank_reference == "412345678901" and re.fullmatch(r"[0-9a-f]{64}", row.payload_sha256)
        assert s.query(AuditLog).filter(AuditLog.action == "GATEWAY_EVIDENCE_RECEIVED").count() == 1
    finally:
        s.close()


def test_duplicate_delivery_is_stored_once(isolated_erp_env):
    c, S = isolated_erp_env["client"], isolated_erp_env["SessionLocal"]
    assert _post(c, _event(), event_id="evt_dup").json()["status"] == "accepted"
    for _ in range(2):
        assert _post(c, _event(), event_id="evt_dup").json()["status"] == "duplicate"
    s = S()
    try:
        assert s.query(PaymentEvidence).count() == 1
    finally:
        s.close()


def test_unrecorded_events_are_acknowledged_not_stored(isolated_erp_env):
    c, S = isolated_erp_env["client"], isolated_erp_env["SessionLocal"]
    r = _post(c, {"event": "order.paid", "payload": {}}, event_id="evt_other")
    assert r.status_code == 200 and r.json()["status"] == "ignored"
    s = S()
    try:
        assert s.query(PaymentEvidence).count() == 0
    finally:
        s.close()


def test_amount_mismatch_is_not_linked(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    c = ctx["client"]
    pay = _submit(ctx, "pay_TestAbc123", 180000)
    assert _post(c, _event(paise=17999900)).json()["status"] == "accepted"      # INR 179,999.00
    ev = c.get(f"{FIN}/payments/{pay['id']}/evidence", headers=ctx["acc"]).json()["data"]
    assert ev["evidence_matches"] is False
    assert ev["items"][0]["matched_payment_id"] is None and ev["items"][0]["match_note"] == "AMOUNT_MISMATCH"


def test_failed_callback_never_counts_as_evidence(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    c = ctx["client"]
    pay = _submit(ctx, "pay_TestAbc123", 180000)
    _post(c, _event(event="payment.failed", status="failed"))
    ev = c.get(f"{FIN}/payments/{pay['id']}/evidence", headers=ctx["acc"]).json()["data"]
    assert ev["evidence_matches"] is False and ev["items"][0]["evidence_status"] == "FAILED"


def test_evidence_endpoints_are_for_accounts_and_admin_only(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    c = ctx["client"]
    pay = _submit(ctx, "pay_TestAbc123", 180000)
    for who in ("buyer", "other"):
        assert c.get(f"{FIN}/payments/{pay['id']}/evidence", headers=ctx[who]).status_code == 403
        assert c.get(f"{FIN}/gateway/evidence", headers=ctx[who]).status_code == 403
    assert c.get(f"{FIN}/gateway/evidence", headers=ctx["acc"]).status_code == 200
    assert c.get(f"{FIN}/gateway/evidence", headers=ctx["admin"]).status_code == 200


# ------------------------------------------------------------------ REQUIRE_PAYMENT_EVIDENCE gate
def test_verification_without_requirement_is_unchanged(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    pay = _submit(ctx, "NEFT-NOEVID-1", 180000)
    assert _verify(ctx, pay["id"]).status_code == 200                # flag off: Phase 21 behaviour exactly


def test_required_evidence_blocks_verification_until_matched_or_overridden(isolated_erp_env, monkeypatch):
    monkeypatch.setattr(settings, "REQUIRE_PAYMENT_EVIDENCE", True)
    ctx = _setup(isolated_erp_env)
    c = ctx["client"]
    pay = _submit(ctx, "pay_TestAbc123", 180000)

    blocked = _verify(ctx, pay["id"])
    assert blocked.status_code == 409 and blocked.json()["error"]["code"] == "PAYMENT_EVIDENCE_REQUIRED"
    short = c.patch(f"{FIN}/payments/{pay['id']}/verify", headers=ctx["acc"],
                    params={"status_update": "VERIFIED", "evidence_override_reason": "too short"})
    assert short.status_code == 409

    _post(c, _event())                                                # the gateway confirms the same reference + amount
    ok = _verify(ctx, pay["id"])
    assert ok.status_code == 200 and ok.json()["data"]["status"] == "VERIFIED"
    s = ctx["S"]()
    try:
        assert s.query(AuditLog).filter(AuditLog.action == "PAYMENT_EVIDENCE_MATCHED").count() == 1
    finally:
        s.close()


def test_required_evidence_override_needs_a_reason_and_is_audited(isolated_erp_env, monkeypatch):
    monkeypatch.setattr(settings, "REQUIRE_PAYMENT_EVIDENCE", True)
    ctx = _setup(isolated_erp_env)
    c = ctx["client"]
    pay = _submit(ctx, "CHQ-778812", 180000)                          # cheque: no gateway evidence exists
    r = c.patch(f"{FIN}/payments/{pay['id']}/verify", headers=ctx["acc"],
                params={"status_update": "VERIFIED", "evidence_override_reason": "Cheque cleared per bank passbook 06-Dec"})
    assert r.status_code == 200, r.text
    s = ctx["S"]()
    try:
        entry = s.query(AuditLog).filter(AuditLog.action == "PAYMENT_EVIDENCE_OVERRIDE").one()
        assert "passbook" in json.dumps(entry.new_values)
    finally:
        s.close()


def test_evidence_for_a_different_amount_does_not_satisfy_the_requirement(isolated_erp_env, monkeypatch):
    monkeypatch.setattr(settings, "REQUIRE_PAYMENT_EVIDENCE", True)
    ctx = _setup(isolated_erp_env)
    pay = _submit(ctx, "pay_TestAbc123", 180000)
    _post(ctx["client"], _event(paise=18000100))                      # INR 180,001.00
    r = _verify(ctx, pay["id"])
    assert r.status_code == 409 and r.json()["error"]["code"] == "PAYMENT_EVIDENCE_REQUIRED"


def test_evidence_that_arrives_before_the_payment_is_submitted_still_counts(isolated_erp_env, monkeypatch):
    monkeypatch.setattr(settings, "REQUIRE_PAYMENT_EVIDENCE", True)
    ctx = _setup(isolated_erp_env)
    _post(ctx["client"], _event())                                    # callback first ...
    pay = _submit(ctx, "pay_TestAbc123", 180000)                      # ... buyer submits the reference afterwards
    assert _verify(ctx, pay["id"]).status_code == 200


# ------------------------------------------------------------------ database backstop & migration
def test_evidence_rows_cannot_be_deleted_or_rewritten(isolated_erp_env):
    c, S = isolated_erp_env["client"], isolated_erp_env["SessionLocal"]
    _post(c, _event())
    s = S()
    try:
        eid = s.query(PaymentEvidence).one().id.hex
    finally:
        s.close()
    for sql in ("DELETE FROM payment_evidence WHERE id = :i",
                "UPDATE payment_evidence SET amount = 1 WHERE id = :i",
                "UPDATE payment_evidence SET gateway_payment_id = 'PAY_OTHER' WHERE id = :i"):
        s = S()
        try:
            with pytest.raises(DBAPIError):
                s.execute(text(sql), {"i": eid}); s.commit()
        finally:
            s.rollback(); s.close()


def test_migration_chain_has_a_single_head_and_creates_the_table():
    versions = Path(__file__).resolve().parents[1] / "alembic" / "versions"
    revs, downs = {}, set()
    for f in versions.glob("*.py"):
        src = f.read_text(encoding="utf-8")
        r = re.search(r'^revision: str = ["\']([A-Za-z0-9]+)["\']', src, re.M)
        d = re.search(r'^down_revision: Union\[str, None\] = ["\']([A-Za-z0-9]+)["\']', src, re.M)
        revs[r.group(1)] = f.name
        if d:
            downs.add(d.group(1))
    heads = set(revs) - downs
    assert heads == {"l8m9n0o1p2q3"}, heads      # Order-no/announcements migration (Phase 26) is the current head.
    assert "payment_evidence" in (versions / revs["f1b2c3d4e5f7"]).read_text(encoding="utf-8")
