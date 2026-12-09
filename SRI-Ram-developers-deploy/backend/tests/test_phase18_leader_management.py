"""Phase 18 - Leader management API: create/edit/KYC/status/activation/register/export/audit."""
import csv
import io
import logging
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

from backend.app.models.registration import RegistrationActivationToken
from backend.app.services.auth_service import now_utc
from phase18_support import BASE, PW, leader_payload, p18  # noqa: F401

ACT = "/api/v1/leader-activation"


def _verify_and_send(env, d):
    c, h = env["client"], env["admin"]
    assert c.post(f"{BASE}/{d['id']}/kyc", json={"decision": "VERIFIED"}, headers=h).status_code == 200
    r = c.post(f"{BASE}/{d['id']}/send-activation", headers=h)
    assert r.status_code == 200, r.text
    from phase18_support import verify_leader_mobile
    verify_leader_mobile(c, env["mails"][-1]["token"], d["mobile"], env["outbox"])
    return r


def test_only_admins_can_use_module(p18):
    c = p18["client"]
    assert c.get(BASE).status_code == 401
    for email, portal in (("p18leader@sriramcity.com", "LEADER"), ("p18member@sriramcity.com", "MEMBER"), ("p18staff@sriramcity.com", "STAFF")):
        h = {"Authorization": "Bearer " + p18["token_for"](email, portal)}
        assert c.get(BASE, headers=h).status_code == 403
        assert c.post(BASE, json=leader_payload(1), headers=h).status_code == 403
        assert c.get(f"{BASE}/export", headers=h).status_code == 403


def test_create_is_draft_inactive_without_any_password_exposed(p18):
    r = p18["client"].post(BASE, json=leader_payload(1), headers=p18["admin"])
    assert r.status_code == 201
    d = r.json()["data"]
    assert d["status"] == "DRAFT" and d["kyc_status"] == "PENDING" and d["version"] == 1
    assert "password" not in r.text.lower() and "hash" not in r.text.lower() and "token" not in r.text.lower()
    assert d["pan_masked"] == "AB******1F" or "*" in d["pan_masked"]
    assert "ABCDE0001F" not in r.text                      # PAN is masked in every response
    assert p18["login"](d["login_id"], "LEADER", PW).status_code == 401
    assert p18["login"]("leader1@example.com", "LEADER", "Anything-123456").status_code == 401


def test_csv_import_creates_multiple_leaders_atomically(p18):
    headers = list(leader_payload().keys())
    rows = [leader_payload(61), leader_payload(62)]
    content = io.StringIO()
    writer = csv.DictWriter(content, fieldnames=headers)
    writer.writeheader(); writer.writerows(rows)
    response = p18["client"].post(f"{BASE}/import-csv", headers=p18["admin"],
                                  files={"file": ("leaders.csv", content.getvalue(), "text/csv")})
    assert response.status_code == 201, response.text
    imported = response.json()["data"]
    assert len(imported) == 2 and all(row["status"] == "DRAFT" for row in imported)
    assert imported[1]["login_id"] != imported[0]["login_id"]

    duplicate_rows = [leader_payload(63), leader_payload(64, email="leader63@example.com")]
    content = io.StringIO()
    writer = csv.DictWriter(content, fieldnames=headers)
    writer.writeheader(); writer.writerows(duplicate_rows)
    rejected = p18["client"].post(f"{BASE}/import-csv", headers=p18["admin"],
                                  files={"file": ("duplicates.csv", content.getvalue(), "text/csv")})
    assert rejected.status_code == 409, rejected.text
    summary = p18["client"].get(f"{BASE}/summary", headers=p18["admin"]).json()["data"]
    assert summary["total"] == 2  # duplicate file was rolled back completely


def test_validation_and_duplicates(p18):
    c, h = p18["client"], p18["admin"]
    for bad in ({"pan_number": "BAD"}, {"mobile": "12345"}, {"email": "nope"}, {"postal_code": "12"},
                {"gst_number": "123"}, {"business_type": "OTHER"}):
        assert c.post(BASE, json=leader_payload(1, **bad), headers=h).status_code == 422, bad
    p18["create"](1)
    assert c.post(BASE, json=leader_payload(2, email="LEADER1@example.com"), headers=h).status_code == 409
    assert c.post(BASE, json=leader_payload(2, mobile="9876500001"), headers=h).status_code == 409
    assert c.post(BASE, json=leader_payload(2, pan_number="ABCDE0001F"), headers=h).status_code == 409


def test_edit_rules_locks_and_version(p18):
    c, h = p18["client"], p18["admin"]
    d = p18["create"](1)
    r = c.patch(f"{BASE}/{d['id']}", json={"city": "Salem", "address_line2": "Near bus stand", "expected_version": 1}, headers=h)
    assert r.status_code == 200 and r.json()["data"]["city"] == "Salem" and r.json()["data"]["version"] == 2
    assert c.patch(f"{BASE}/{d['id']}", json={"city": "X1", "expected_version": 1}, headers=h).status_code == 409   # stale
    for forbidden in ({"login_id": "SL-1"}, {"reference_id": "SM-1"}, {"status": "ACTIVE"}, {"kyc_status": "VERIFIED"}, {"user_id": "x"}):
        assert c.patch(f"{BASE}/{d['id']}", json=forbidden, headers=h).status_code == 422
    assert c.patch(f"{BASE}/{d['id']}", json={}, headers=h).status_code == 422
    # identity change resets verified KYC
    assert c.post(f"{BASE}/{d['id']}/kyc", json={"decision": "VERIFIED"}, headers=h).status_code == 200
    r = c.patch(f"{BASE}/{d['id']}", json={"pan_number": "ZZZZZ9999Z"}, headers=h)
    assert r.json()["data"]["kyc_status"] == "PENDING"
    # after activation contact/identity are locked, address/name are not
    a, _ = p18["make_active"](2)
    assert c.patch(f"{BASE}/{a['id']}", json={"email": "new@example.com"}, headers=h).status_code == 409
    assert c.patch(f"{BASE}/{a['id']}", json={"pan_number": "ZZZZZ8888Z"}, headers=h).status_code == 409
    assert c.patch(f"{BASE}/{a['id']}", json={"city": "Karur", "full_name": "Renamed Leader"}, headers=h).status_code == 200


def test_activation_requires_verified_kyc_and_never_returns_the_link(p18):
    c, h = p18["client"], p18["admin"]
    d = p18["create"](1)
    assert c.post(f"{BASE}/{d['id']}/send-activation", headers=h).status_code == 409          # KYC not verified
    r = _verify_and_send(p18, d)
    body = r.text
    token = p18["mails"][-1]["token"]
    assert token not in body and r.json()["data"]["status"] == "PENDING_VERIFICATION"
    assert r.json()["data"]["activation_delivery"] == "SENT"
    assert p18["mails"][-1]["login_id"] == d["login_id"]
    s = p18["Session"]()
    try:   # only a hash is stored
        rows = s.query(RegistrationActivationToken).all()
        assert rows and all(token not in (x.token_hash or "") and len(x.token_hash) == 64 for x in rows)
    finally:
        s.close()


def test_full_activation_flow_single_use_and_leader_sets_own_password(p18):
    c, h = p18["client"], p18["admin"]
    d = p18["create"](1)
    _verify_and_send(p18, d)
    tok = p18["mails"][-1]["token"]
    info = c.post(f"{ACT}/inspect", json={"token": tok})
    assert info.status_code == 200 and info.json()["data"]["login_id"] == d["login_id"]
    assert "leader1@example.com" not in info.text                       # e-mail is masked
    good = "Kestrel1-Harbour-Quartz9"
    # a weak / mismatched password does not burn the link
    assert c.post(f"{ACT}/complete", json={"token": tok, "password": "short", "confirm_password": "short"}).status_code == 422
    assert c.post(f"{ACT}/complete", json={"token": tok, "password": "onlyletterslongpassword", "confirm_password": "onlyletterslongpassword"}).status_code == 422
    assert c.post(f"{ACT}/complete", json={"token": tok, "password": good, "confirm_password": good + "x"}).status_code == 422
    assert c.post(f"{ACT}/complete", json={"token": tok, "password": good, "confirm_password": good}).status_code == 200
    # single use
    again = c.post(f"{ACT}/complete", json={"token": tok, "password": good, "confirm_password": good})
    assert again.status_code == 400 and again.json()["error"]["code"] == "INVALID_ACTIVATION_LINK"
    assert c.post(f"{ACT}/inspect", json={"token": tok}).status_code == 400
    got = c.get(f"{BASE}/{d['id']}", headers=h).json()["data"]
    assert got["status"] == "ACTIVE" and got["email_verified_at"] and got["activated_at"]
    lg = p18["login"](d["login_id"], "LEADER", good)
    assert lg.status_code == 200 and lg.json()["data"]["portal"] == "LEADER"
    assert p18["login"](d["login_id"], "LEADER", PW).status_code == 401


def test_leader_activation_requires_mobile_otp(p18):
    c = p18["client"]
    d = p18["create"](8)
    assert c.post(f"{BASE}/{d['id']}/kyc", json={"decision": "VERIFIED"}, headers=p18["admin"] ).status_code == 200
    assert c.post(f"{BASE}/{d['id']}/send-activation", headers=p18["admin"]).status_code == 200
    token = p18["mails"][-1]["token"]
    response = c.post(f"{ACT}/complete", json={"token": token, "password": "Kestrel8-Harbour-Quartz9",
                                                   "confirm_password": "Kestrel8-Harbour-Quartz9"})
    assert response.status_code == 409 and response.json()["error"]["code"] == "VERIFY_MOBILE_FIRST"
    from phase18_support import verify_leader_mobile
    verify_leader_mobile(c, token, d["mobile"], p18["outbox"])
    assert c.post(f"{ACT}/complete", json={"token": token, "password": "Kestrel8-Harbour-Quartz9",
                                             "confirm_password": "Kestrel8-Harbour-Quartz9"}).status_code == 200


def test_expired_unknown_and_superseded_links_are_rejected_generically(p18):
    c = p18["client"]
    d = p18["create"](1)
    _verify_and_send(p18, d)
    old = p18["mails"][-1]["token"]
    s = p18["Session"]()
    try:
        s.query(RegistrationActivationToken).update({"expires_at": now_utc() - timedelta(seconds=1)})
        s.commit()
    finally:
        s.close()
    msgs = set()
    for t in (old, "x" * 64):
        r = c.post(f"{ACT}/complete", json={"token": t, "password": "Kestrel1-Harbour-Quartz9", "confirm_password": "Kestrel1-Harbour-Quartz9"})
        assert r.status_code == 400
        msgs.add(r.json()["error"]["message"])
    assert len(msgs) == 1                                               # no oracle between expired and unknown
    # resend voids the previous link and issues a new one
    d2 = p18["create"](2)
    _verify_and_send(p18, d2)
    first = p18["mails"][-1]["token"]
    assert c.post(f"{BASE}/{d2['id']}/resend-activation", headers=p18["admin"]).status_code == 200
    second = p18["mails"][-1]["token"]
    assert first != second
    pw = "Kestrel2-Harbour-Quartz9"
    assert c.post(f"{ACT}/complete", json={"token": first, "password": pw, "confirm_password": pw}).status_code == 400
    assert c.post(f"{ACT}/complete", json={"token": second, "password": pw, "confirm_password": pw}).status_code == 200


def test_resend_cooldown_and_state_rules(p18, monkeypatch):
    from backend.app.core.config import settings
    c, h = p18["client"], p18["admin"]
    d = p18["create"](1)
    assert c.post(f"{BASE}/{d['id']}/resend-activation", headers=h).status_code == 409           # still Draft
    _verify_and_send(p18, d)
    monkeypatch.setattr(settings, "LEADER_RESEND_COOLDOWN_SECONDS", 300)
    r = c.post(f"{BASE}/{d['id']}/resend-activation", headers=h)
    assert r.status_code == 429 and r.json()["error"]["code"] == "RESEND_COOLDOWN"
    monkeypatch.setattr(settings, "LEADER_RESEND_COOLDOWN_SECONDS", 0)
    monkeypatch.setattr(settings, "LEADER_RESEND_MAX_PER_DAY", 1)
    assert c.post(f"{BASE}/{d['id']}/resend-activation", headers=h).status_code == 429          # 1 already issued today


def test_concurrent_double_submit_activates_exactly_once(p18):
    d = p18["create"](1)
    _verify_and_send(p18, d)
    tok = p18["mails"][-1]["token"]
    pw = "Kestrel1-Harbour-Quartz9"
    barrier = threading.Barrier(6)
    codes = []

    def go(_):
        barrier.wait(timeout=20)
        codes.append(p18["client"].post(f"{ACT}/complete", json={"token": tok, "password": pw, "confirm_password": pw}).status_code)

    with ThreadPoolExecutor(6) as pool:
        list(pool.map(go, range(6)))
    assert codes.count(200) == 1 and all(x in (200, 400) for x in codes), codes


def test_status_machine_and_session_revocation(p18):
    c, h = p18["client"], p18["admin"]
    d, pw = p18["make_active"](1)
    lg = p18["login"](d["login_id"], "LEADER", pw)
    access = lg.json()["data"]["access_token"]
    assert c.get("/api/v1/auth/notifications", headers={"Authorization": f"Bearer {access}"}).status_code == 200
    assert c.post(f"{BASE}/{d['id']}/suspend", json={}, headers=h).status_code == 422                # reason required
    assert c.post(f"{BASE}/{d['id']}/suspend", json={"reason": "Compliance hold"}, headers=h).status_code == 200
    assert c.get("/api/v1/auth/notifications", headers={"Authorization": f"Bearer {access}"}).status_code in (401, 403)
    assert p18["login"](d["login_id"], "LEADER", pw).status_code == 401
    assert c.post(f"{BASE}/{d['id']}/reactivate", json={}, headers=h).status_code == 200
    assert p18["login"](d["login_id"], "LEADER", pw).status_code == 200
    # illegal moves
    x = p18["create"](2)
    for target in ("ACTIVE", "SUSPENDED"):
        assert c.post(f"{BASE}/{x['id']}/status", json={"status": target, "reason": "because"}, headers=h).status_code == 409
    assert c.post(f"{BASE}/{d['id']}/status", json={"status": "DRAFT"}, headers=h).status_code == 409
    assert c.post(f"{BASE}/{x['id']}/status", json={"status": "REJECTED"}, headers=h).status_code == 422
    assert c.post(f"{BASE}/{x['id']}/status", json={"status": "REJECTED", "reason": "Docs invalid"}, headers=h).status_code == 200
    assert c.post(f"{BASE}/{x['id']}/status", json={"status": "DRAFT"}, headers=h).status_code == 200


def test_rejecting_or_unverifying_voids_pending_link(p18):
    c, h = p18["client"], p18["admin"]
    d = p18["create"](1)
    _verify_and_send(p18, d)
    tok = p18["mails"][-1]["token"]
    assert c.post(f"{BASE}/{d['id']}/status", json={"status": "REJECTED", "reason": "Fraud check"}, headers=h).status_code == 200
    pw = "Kestrel1-Harbour-Quartz9"
    assert c.post(f"{ACT}/complete", json={"token": tok, "password": pw, "confirm_password": pw}).status_code == 400
    # editing contact details while pending voids the link and returns to Draft
    e = p18["create"](2)
    _verify_and_send(p18, e)
    tok2 = p18["mails"][-1]["token"]
    r = c.patch(f"{BASE}/{e['id']}", json={"email": "changed2@example.com"}, headers=h)
    assert r.json()["data"]["status"] == "DRAFT"
    assert c.post(f"{ACT}/complete", json={"token": tok2, "password": pw, "confirm_password": pw}).status_code == 400


def test_register_search_filter_paginate_sort(p18):
    c, h = p18["client"], p18["admin"]
    for n in range(1, 8):
        p18["create"](n, city="Erode" if n % 2 else "Salem")
    p18["make_active"](8)
    r = c.get(BASE, params={"page_size": 3, "page": 1}, headers=h).json()
    assert r["meta"] == {"total": 8, "page": 1, "page_size": 3, "pages": 3} and len(r["data"]) == 3
    seen = []
    for pg in (1, 2, 3):
        seen += [x["id"] for x in c.get(BASE, params={"page_size": 3, "page": pg}, headers=h).json()["data"]]
    assert len(seen) == len(set(seen)) == 8                                   # no repeats/skips across pages
    assert c.get(BASE, params={"page_size": 101}, headers=h).status_code == 422
    assert c.get(BASE, params={"status": "ACTIVE"}, headers=h).json()["meta"]["total"] == 1
    assert c.get(BASE, params={"status": "BOGUS"}, headers=h).status_code == 422
    assert c.get(BASE, params={"search": "SL-"}, headers=h).json()["meta"]["total"] == 8
    assert c.get(BASE, params={"search": "leader3@"}, headers=h).json()["meta"]["total"] == 1
    assert c.get(BASE, params={"search": "Salem"}, headers=h).json()["meta"]["total"] == 3
    assert c.get(BASE, params={"search": "%"}, headers=h).json()["meta"]["total"] == 0       # wildcard is literal
    assert c.get(BASE, params={"search": "' OR 1=1 --"}, headers=h).json()["meta"]["total"] == 0
    asc = [x["login_id"] for x in c.get(BASE, params={"sort": "login_id", "order": "asc", "page_size": 100}, headers=h).json()["data"]]
    assert asc == sorted(asc)
    assert c.get(BASE, params={"sort": "hashed_password"}, headers=h).status_code == 422
    assert c.get(BASE, params={"kyc_status": "VERIFIED"}, headers=h).json()["meta"]["total"] == 1
    assert c.get(f"{BASE}/summary", headers=h).json()["data"]["total"] == 8


def test_export_csv_respects_filters_masks_pan_blocks_formulas_and_is_audited(p18):
    c, h = p18["client"], p18["admin"]
    p18["create"](1, business_name="=HYPERLINK(\"http://evil\")")
    p18["create"](2, city="Salem")
    r = c.get(f"{BASE}/export", params={"search": "Test Leader"}, headers=h)
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"] and r.headers["cache-control"] == "no-store"
    rows = list(csv.reader(io.StringIO(r.text.lstrip("﻿"))))
    assert rows[0][:3] == ["Login ID", "Reference ID", "Status"] and len(rows) == 2 + 0 or len(rows) == 3
    assert "ABCDE0001F" not in r.text and "ABCDE0002F" not in r.text
    assert any(cell.startswith("'=HYPERLINK") for row in rows for cell in row)
    only = c.get(f"{BASE}/export", params={"city": "x", "search": "Salem"}, headers=h)
    assert len(list(csv.reader(io.StringIO(only.text.lstrip("﻿"))))) == 2
    hist = c.get(f"{BASE}/{p18['create'](3)['id']}/audit", headers=h)
    assert hist.status_code == 200
    s = p18["Session"]()
    try:
        from backend.app.models.system import AuditLog
        assert s.query(AuditLog).filter(AuditLog.action == "LEADER_REGISTER_EXPORTED").count() == 2
    finally:
        s.close()


def test_export_row_cap(p18, monkeypatch):
    from backend.app.core.config import settings
    monkeypatch.setattr(settings, "LEADER_EXPORT_MAX_ROWS", 1)
    p18["create"](1)
    p18["create"](2)
    assert p18["client"].get(f"{BASE}/export", headers=p18["admin"]).status_code == 422


def test_audit_history_is_complete_ordered_and_leaks_nothing(p18):
    c, h = p18["client"], p18["admin"]
    d = p18["create"](1)
    c.patch(f"{BASE}/{d['id']}", json={"city": "Karur", "pan_number": "ZZZZZ7777Z"}, headers=h)
    _verify_and_send(p18, d)
    tok = p18["mails"][-1]["token"]
    pw = "Kestrel1-Harbour-Quartz9"
    c.post(f"{ACT}/complete", json={"token": tok, "password": pw, "confirm_password": pw})
    c.post(f"{BASE}/{d['id']}/suspend", json={"reason": "Hold"}, headers=h)
    r = c.get(f"{BASE}/{d['id']}/audit", headers=h).json()
    actions = [x["action"] for x in r["data"]]
    assert actions == ["LEADER_SUSPENDED", "LEADER_ACTIVATED", "LEADER_ACTIVATION_SENT", "LEADER_KYC_REVIEWED",
                       "LEADER_UPDATED", "LEADER_CREATED"][:len(actions)] and len(actions) == 6
    blob = c.get(f"{BASE}/{d['id']}/audit", headers=h).text
    assert tok not in blob and pw not in blob and "ZZZZZ7777Z" not in blob and "ABCDE0001F" not in blob
    assert r["data"][0]["actor_name"] and r["meta"]["total"] == 6
    assert c.get(f"{BASE}/00000000-0000-0000-0000-000000000000/audit", headers=h).status_code == 404


def test_password_and_link_never_reach_logs(p18, caplog):
    caplog.set_level(logging.DEBUG)
    d = p18["create"](1)
    _verify_and_send(p18, d)
    tok = p18["mails"][-1]["token"]
    pw = "Kestrel1-Harbour-Quartz9"
    p18["client"].post(f"{ACT}/complete", json={"token": tok, "password": "weak1", "confirm_password": "weak1"})
    p18["client"].post(f"{ACT}/complete", json={"token": tok, "password": pw, "confirm_password": pw})
    assert pw not in caplog.text and tok not in caplog.text


def test_activation_endpoint_throttles_repeated_bad_links(p18, monkeypatch):
    from backend.app.core.config import settings
    monkeypatch.setattr(settings, "LOGIN_MAX_FAILED_PER_IP", 3)
    codes = [p18["client"].post(f"{ACT}/inspect", json={"token": "z" * 40 + str(i)}).status_code for i in range(5)]
    assert codes[:3] == [400, 400, 400] and codes[-1] == 429
