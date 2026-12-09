"""Phase 25 part 4B: Leader joining fee (record -> verify -> receipt -> activation gate -> refund).

Run:  pytest backend/tests/test_phase25_leader_fee.py
"""
from datetime import date, timedelta

import pytest

from backend.app.core.config import settings
from backend.app.models.system import AuditLog
from phase18_support import p18  # noqa: F401

L = "/api/v1/admin/leaders"


@pytest.fixture()
def env(p18, monkeypatch):
    monkeypatch.setattr(settings, "LEADER_FEE_REQUIRED", True)
    p18["make_user"]("p18admin2@sriramcity.com", ["ADMIN"], login_id="ADM-P18B")
    p18["admin2"] = {"Authorization": "Bearer " + p18["token_for"]("p18admin2@sriramcity.com", "ADMIN")}
    return p18


def active(env, monkeypatch, n):
    """ACTIVE Leader built with the gate off (setup helper only); the gate is switched back on afterwards."""
    monkeypatch.setattr(settings, "LEADER_FEE_REQUIRED", False)
    try:
        return env["make_active"](n)
    finally:
        monkeypatch.setattr(settings, "LEADER_FEE_REQUIRED", True)


def body(ref="UTR1000001", **o):
    d = {"amount": "50000", "method": "BANK_TRANSFER", "reference_number": ref, "received_on": date.today().isoformat()}
    d.update(o)
    return d


def record(env, lid, **o):
    return env["client"].post(f"{L}/{lid}/fee", json=body(**o), headers=env["admin"])


def verify(env, lid, fid, who="admin2"):
    return env["client"].post(f"{L}/{lid}/fee/{fid}/decision", json={"decision": "VERIFY"}, headers=env[who])


def kyc(env, lid):
    assert env["client"].post(f"{L}/{lid}/kyc", json={"decision": "VERIFIED"}, headers=env["admin"]).status_code == 200


def audit_actions(env):
    S = env["Session"]()
    try:
        return {a.action for a in S.query(AuditLog).all()}
    finally:
        S.close()


def test_activation_blocked_until_fee_verified_then_allowed(env):
    d = env["create"](1)
    kyc(env, d["id"])
    r = env["client"].post(f"{L}/{d['id']}/send-activation", headers=env["admin"])
    assert r.status_code == 409 and "joining fee" in r.text
    fid = record(env, d["id"]).json()["data"]["id"]
    # recorded but not verified: still blocked
    assert env["client"].post(f"{L}/{d['id']}/send-activation", headers=env["admin"]).status_code == 409
    v = verify(env, d["id"], fid)
    assert v.status_code == 200, v.text
    assert v.json()["data"]["receipt_number"].startswith("LDR-RCPT-")
    assert env["client"].post(f"{L}/{d['id']}/send-activation", headers=env["admin"]).status_code == 200
    assert {"LEADER_FEE_RECORDED", "LEADER_FEE_VERIFIED"} <= audit_actions(env)


def test_exact_amount_reference_and_date_rules(env):
    d = env["create"](1)
    assert record(env, d["id"], amount="49999").status_code == 422
    assert record(env, d["id"], amount="50001").status_code == 422
    assert record(env, d["id"], reference_number="ab").status_code == 422
    assert record(env, d["id"], received_on=(date.today() + timedelta(days=2)).isoformat()).status_code == 422
    assert record(env, d["id"]).status_code == 201
    assert record(env, d["id"], reference_number="UTR2").status_code == 409          # one live fee per Leader
    d2 = env["create"](2)
    assert record(env, d2["id"]).status_code == 409                                    # same reference reused


def test_maker_checker_and_reject_needs_reason(env):
    d = env["create"](1)
    fid = record(env, d["id"]).json()["data"]["id"]
    assert verify(env, d["id"], fid, who="admin").status_code == 403                   # recorder cannot verify
    short = env["client"].post(f"{L}/{d['id']}/fee/{fid}/decision", json={"decision": "REJECT", "reason": "no"}, headers=env["admin2"])
    assert short.status_code == 422
    ok = env["client"].post(f"{L}/{d['id']}/fee/{fid}/decision", json={"decision": "REJECT", "reason": "Bank credit not found"}, headers=env["admin2"])
    assert ok.status_code == 200 and ok.json()["data"]["status"] == "REJECTED" and ok.json()["data"]["receipt_number"] is None
    # a rejected entry frees both the Leader slot and the reference
    assert record(env, d["id"]).status_code == 201


def test_receipt_numbers_are_sequential_and_pdf_only_when_verified(env):
    a, b = env["create"](1), env["create"](2)
    fa = record(env, a["id"], reference_number="UTR-A").json()["data"]["id"]
    fb = record(env, b["id"], reference_number="UTR-B").json()["data"]["id"]
    assert env["client"].get(f"{L}/{a['id']}/fee/{fa}/receipt.pdf", headers=env["admin"]).status_code == 409
    ra = verify(env, a["id"], fa).json()["data"]["receipt_number"]
    rb = verify(env, b["id"], fb).json()["data"]["receipt_number"]
    assert int(rb.rsplit("-", 1)[1]) == int(ra.rsplit("-", 1)[1]) + 1
    pdf = env["client"].get(f"{L}/{a['id']}/fee/{fa}/receipt.pdf", headers=env["admin"])
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")


def test_refund_is_two_admin_with_reason_and_suspends_leader(env, monkeypatch):
    d, pw = active(env, monkeypatch, 1)
    fid = record(env, d["id"]).json()["data"]["id"]
    verify(env, d["id"], fid)
    c = env["client"]
    assert c.post(f"{L}/{d['id']}/fee/{fid}/refund-request", json={"reason": "short"}, headers=env["admin"]).status_code == 422
    assert c.post(f"{L}/{d['id']}/fee/{fid}/refund-request", json={"reason": "Leader withdrew before start"}, headers=env["admin"]).status_code == 200
    same = c.post(f"{L}/{d['id']}/fee/{fid}/refund-decision",
                  json={"decision": "APPROVE", "note": "Approved as asked", "approval_reference": "NEFT-77"}, headers=env["admin"])
    assert same.status_code == 403
    noref = c.post(f"{L}/{d['id']}/fee/{fid}/refund-decision", json={"decision": "APPROVE", "note": "Approved as asked"}, headers=env["admin2"])
    assert noref.status_code == 422
    ok = c.post(f"{L}/{d['id']}/fee/{fid}/refund-decision",
                json={"decision": "APPROVE", "note": "Approved as asked", "approval_reference": "NEFT-77"}, headers=env["admin2"])
    assert ok.status_code == 200 and ok.json()["data"]["status"] == "REFUNDED"
    assert c.get(f"{L}/{d['id']}", headers=env["admin"]).json()["data"]["status"] == "SUSPENDED"
    assert {"LEADER_FEE_REFUND_REQUESTED", "LEADER_FEE_REFUND_APPROVED"} <= audit_actions(env)
    # receipt number is kept for history, and a fresh fee can be recorded later
    assert ok.json()["data"]["receipt_number"].startswith("LDR-RCPT-")
    assert record(env, d["id"], reference_number="UTR-NEW").status_code == 201


def test_leader_sees_only_own_fee_and_cannot_use_admin_endpoints(env, monkeypatch):
    d, pw = active(env, monkeypatch, 1)
    other, _ = active(env, monkeypatch, 2)
    fid = record(env, d["id"], reference_number="UTR-M").json()["data"]["id"]
    verify(env, d["id"], fid)
    tok = env["login"](d["login_id"], "LEADER", pw).json()["data"]["access_token"]
    h = {"Authorization": f"Bearer {tok}"}
    mine = env["client"].get("/api/v1/leader/team/fee", headers=h)
    assert mine.status_code == 200 and mine.json()["data"]["fee_status"] == "VERIFIED"
    assert env["client"].get(f"/api/v1/leader/team/fee/{fid}/receipt.pdf", headers=h).content.startswith(b"%PDF")
    assert env["client"].post(f"{L}/{d['id']}/fee", json=body("UTR-X"), headers=h).status_code == 403
    assert env["client"].get(f"{L}/{other['id']}/fee", headers=h).status_code == 403


def test_reactivation_needs_a_verified_fee_after_a_refund(env, monkeypatch):
    d, pw = active(env, monkeypatch, 1)
    c, lid = env["client"], d["id"]
    fid = record(env, lid).json()["data"]["id"]
    verify(env, lid, fid)
    # Plain suspension keeps the verified fee, so reactivation is allowed.
    assert c.post(f"{L}/{lid}/suspend", json={"reason": "Paperwork check"}, headers=env["admin"]).status_code == 200
    assert c.post(f"{L}/{lid}/reactivate", json={"reason": "Paperwork done"}, headers=env["admin"]).status_code == 200
    # Refund suspends the Leader and the fee is gone, so reactivation is blocked.
    assert c.post(f"{L}/{lid}/fee/{fid}/refund-request", json={"reason": "Leader withdrew before start"}, headers=env["admin"]).status_code == 200
    assert c.post(f"{L}/{lid}/fee/{fid}/refund-decision",
                  json={"decision": "APPROVE", "note": "Approved as asked", "approval_reference": "NEFT-88"}, headers=env["admin2"]).status_code == 200
    blocked = c.post(f"{L}/{lid}/reactivate", json={"reason": "Back again"}, headers=env["admin"])
    assert blocked.status_code == 409 and blocked.json()["error"]["code"] == "FEE_NOT_VERIFIED"
    # A new fee, once verified by the second Admin, lifts the block.
    nid = record(env, lid, reference_number="UTR-AGAIN").json()["data"]["id"]
    verify(env, lid, nid)
    assert c.post(f"{L}/{lid}/reactivate", json={"reason": "New fee verified"}, headers=env["admin"]).status_code == 200
