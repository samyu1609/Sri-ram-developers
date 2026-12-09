"""Phase 19 - member onboarding, OTP safety, ownership, sensitive data.  *** WRITTEN BUT NOT YET EXECUTED *** (see docs)."""
import os
import re
import time
from datetime import timedelta

import pytest

from backend.app.core import field_crypto
from backend.app.core.config import Settings, settings
from backend.app.models.member_onboarding import MemberRegistration, OtpChallenge
from backend.app.services.auth_service import now_utc
from phase18_support import PW, p18  # noqa: F401

PUB = "/api/v1/member-registration"
LEAD = "/api/v1/leader/members"
ADM = "/api/v1/admin/member-registrations"
MEMBER_PW = "Heron-Quarry-Lantern42"


@pytest.fixture()
def env(p18, monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "ENVIRONMENT", "test")
    monkeypatch.setattr(settings, "SMS_PROVIDER", "local_dev")
    monkeypatch.setattr(settings, "EMAIL_VERIFICATION_PROVIDER", "local_dev")
    monkeypatch.setattr(settings, "OTP_LOCAL_DEV_OUTBOX_DIR", str(tmp_path))
    monkeypatch.setattr(settings, "OTP_RESEND_COOLDOWN_SECONDS", 0)
    field_crypto.reset_cache()
    p18["outbox"] = tmp_path
    return p18


def leader_headers(env, n=1):
    d, pw = env["make_active"](n)
    r = env["login"](d["login_id"], "LEADER", pw)
    assert r.status_code == 200, r.text
    return d, {"Authorization": "Bearer " + r.json()["data"]["access_token"]}


def invite_token(env, h):
    r = env["client"].get(f"{LEAD}/dashboard", headers=h)
    assert r.status_code == 200, r.text
    return r.json()["data"]["invitation_link"].split("invite=")[1]


def payload(token, n=1, **over):
    body = {"token": token, "full_name": f"Applicant {n}", "dob": "1990-05-17", "mobile": f"9{n:09d}",
            "email": f"applicant{n}@example.com", "address_line1": "1 Test St", "city": "Erode", "state": "Tamil Nadu",
            "postal_code": "638001"}
    body.update(over)
    return body


def read_otp(env, channel, dest):
    safe = re.sub(r"[^A-Za-z0-9_.-]", "_", dest)
    txt = (env["outbox"] / f"{channel}_{safe}.txt").read_text()
    return re.search(r"otp=(\d+)", txt).group(1)


def start(env, token, n=1, **over):
    r = env["client"].post(f"{PUB}/start", json=payload(token, n, **over))
    assert r.status_code == 200, r.text
    d = r.json()["data"]
    return d["registration_id"], {"X-Registration-Token": d["registration_token"]}


def verify_both(env, rid, th, n=1):
    c = env["client"]
    for ch, dest in (("MOBILE", f"+91{9 * 10**9 + n}"), ("EMAIL", f"applicant{n}@example.com")):
        assert c.post(f"{PUB}/{rid}/otp/send", json={"channel": ch}, headers=th).status_code == 200
        r = c.post(f"{PUB}/{rid}/otp/verify", json={"channel": ch, "code": read_otp(env, ch, dest)}, headers=th)
        assert r.status_code == 200, r.text


def finish(env, rid, th):
    c = env["client"]
    assert c.post(f"{PUB}/{rid}/password", json={"password": MEMBER_PW, "confirm_password": MEMBER_PW}, headers=th).status_code == 200
    from backend.app.services.member_onboarding_service import PRIVACY_NOTICE_VERSION as P, TERMS_VERSION as T
    r = c.post(f"{PUB}/{rid}/submit", json={"accept_privacy_notice": True, "accept_terms": True,
                                             "privacy_notice_version": P, "terms_version": T}, headers=th)
    assert r.status_code == 200, r.text


def test_full_flow_to_active_member(env):
    c = env["client"]
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh))
    verify_both(env, rid, th)
    finish(env, rid, th)
    assert c.get(f"{PUB}/{rid}/status", headers=th).json()["data"]["status"] == "PENDING_APPROVAL"
    r = c.post(f"{ADM}/{rid}/approve", json={}, headers=env["admin"])
    assert r.status_code == 200, r.text
    login_id = r.json()["data"]["member_login_id"]
    assert re.fullmatch(r"MB-\d{6}-\d{4}", login_id)
    assert env["login"](login_id, "MEMBER", MEMBER_PW).status_code == 200      # own password works


def test_member_registration_accepts_leader_reference_id(env):
    leader, _ = env["make_active"](1)
    response = env["client"].post(f"{PUB}/invitation/by-reference", json={"reference_id": leader["reference_id"].lower()})
    assert response.status_code == 200, response.text
    link = response.json()["data"]["invitation_link"]
    token = link.split("invite=", 1)[1]
    inspected = env["client"].post(f"{PUB}/invitation/inspect", json={"token": token})
    assert inspected.status_code == 200, inspected.text
    assert inspected.json()["data"]["leader_reference_id"] == leader["reference_id"]
    assert inspected.json()["data"]["accepting_registrations"] is True

    invalid = env["client"].post(f"{PUB}/invitation/by-reference", json={"reference_id": "SM-209901-999"})
    assert invalid.status_code == 400


def test_approved_members_are_placed_in_bounded_tree_and_member_view_is_limited(env):
    c = env["client"]
    leader, lh = leader_headers(env)
    invite = invite_token(env, lh)
    logins = []
    for n in range(1, 4):
        rid, th = start(env, invite, n)
        verify_both(env, rid, th, n)
        finish(env, rid, th)
        approved = c.post(f"{ADM}/{rid}/approve", json={}, headers=env["admin"])
        assert approved.status_code == 200, approved.text
        logins.append(approved.json()["data"]["member_login_id"])

    tree = c.get(f"{LEAD}/tree", headers=lh)
    assert tree.status_code == 200, tree.text
    root = tree.json()["data"]
    assert root["member_count"] == 3
    assert [n["placement_side"] for n in root["children"]] == ["LEFT", "RIGHT"]
    assert root["children"][0]["children"][0]["member_login_id"] == logins[2]
    admin_tree = c.get(f"{ADM}/tree", params={"leader_id": leader["id"]}, headers=env["admin"])
    assert admin_tree.status_code == 200, admin_tree.text
    assert admin_tree.json()["data"]["member_count"] == 3

    member_token = env["login"](logins[0], "MEMBER", MEMBER_PW).json()["data"]["access_token"]
    member_tree_response = c.get("/api/v1/member/tree", headers={"Authorization": f"Bearer {member_token}"})
    assert member_tree_response.status_code == 200, member_tree_response.text
    visible = member_tree_response.json()["data"]
    assert visible["scope"] == "MEMBER"
    assert visible["leader"]["login_id"] == leader["login_id"]
    assert len(visible["direct_children"]) == 1
    assert "children" not in visible["self"]


def test_cannot_log_in_before_approval_and_reject_needs_reason(env):
    c = env["client"]
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh))
    verify_both(env, rid, th); finish(env, rid, th)
    assert c.post(f"{ADM}/{rid}/reject", json={"reason": ""}, headers=env["admin"]).status_code == 422
    r = c.post(f"{ADM}/{rid}/reject", json={"reason": "KYC documents unclear"}, headers=env["admin"])
    assert r.status_code == 200 and r.json()["data"]["status"] == "REJECTED"
    assert c.post(f"{ADM}/{rid}/approve", json={}, headers=env["admin"]).status_code == 409


def test_steps_cannot_be_skipped(env):
    c = env["client"]
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh))
    assert c.post(f"{PUB}/{rid}/password", json={"password": MEMBER_PW, "confirm_password": MEMBER_PW}, headers=th).status_code == 409
    assert c.post(f"{PUB}/{rid}/submit", json={"accept_privacy_notice": True, "accept_terms": True,
                                               "privacy_notice_version": "x", "terms_version": "x"}, headers=th).status_code in (409, 422)


def test_duplicate_mobile_and_email_blocked(env):
    c = env["client"]
    _, lh = leader_headers(env)
    t = invite_token(env, lh)
    start(env, t, 1)
    assert c.post(f"{PUB}/start", json=payload(t, 2, mobile="9000000001")).status_code == 409      # same mobile
    assert c.post(f"{PUB}/start", json=payload(t, 1, mobile="9000000009")).status_code == 409      # same e-mail


def test_otp_wrong_code_burns_after_5_and_correct_code_then_fails(env):
    c = env["client"]
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh))
    c.post(f"{PUB}/{rid}/otp/send", json={"channel": "MOBILE"}, headers=th)
    good = read_otp(env, "MOBILE", "+919000000001")
    bad = "000000" if good != "000000" else "111111"
    for _ in range(5):
        assert c.post(f"{PUB}/{rid}/otp/verify", json={"channel": "MOBILE", "code": bad}, headers=th).status_code == 400
    assert c.post(f"{PUB}/{rid}/otp/verify", json={"channel": "MOBILE", "code": good}, headers=th).status_code == 400   # burned


def test_otp_expired_and_reuse_rejected(env):
    c, S = env["client"], env["Session"]
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh))
    c.post(f"{PUB}/{rid}/otp/send", json={"channel": "MOBILE"}, headers=th)
    code = read_otp(env, "MOBILE", "+919000000001")
    s = S(); s.query(OtpChallenge).update({"expires_at": now_utc() - timedelta(seconds=1)}); s.commit(); s.close()
    assert c.post(f"{PUB}/{rid}/otp/verify", json={"channel": "MOBILE", "code": code}, headers=th).status_code == 400
    c.post(f"{PUB}/{rid}/otp/send", json={"channel": "MOBILE"}, headers=th)
    new = read_otp(env, "MOBILE", "+919000000001")
    assert c.post(f"{PUB}/{rid}/otp/verify", json={"channel": "MOBILE", "code": new}, headers=th).status_code == 200
    assert c.post(f"{PUB}/{rid}/otp/verify", json={"channel": "MOBILE", "code": new}, headers=th).status_code == 400   # reuse


def test_new_otp_supersedes_old(env):
    c = env["client"]
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh))
    c.post(f"{PUB}/{rid}/otp/send", json={"channel": "EMAIL"}, headers=th)
    first = read_otp(env, "EMAIL", "applicant1@example.com")
    for _ in range(20):                       # ensure the second code differs from the first
        c.post(f"{PUB}/{rid}/otp/send", json={"channel": "EMAIL"}, headers=th)
        second = read_otp(env, "EMAIL", "applicant1@example.com")
        if second != first:
            break
    assert c.post(f"{PUB}/{rid}/otp/verify", json={"channel": "EMAIL", "code": first}, headers=th).status_code == 400


def test_send_rate_limit_per_destination(env, monkeypatch):
    c = env["client"]
    monkeypatch.setattr(settings, "OTP_MAX_SENDS_PER_HOUR", 2)
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh))
    codes = [c.post(f"{PUB}/{rid}/otp/send", json={"channel": "MOBILE"}, headers=th).status_code for _ in range(3)]
    assert codes == [200, 200, 429]


def test_provider_not_configured_never_pretends(env, monkeypatch):
    c = env["client"]
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh))
    monkeypatch.setattr(settings, "SMS_PROVIDER", "")
    r = c.post(f"{PUB}/{rid}/otp/send", json={"channel": "MOBILE"}, headers=th)
    assert r.status_code == 503 and r.json()["error"]["code"] == "OTP_PROVIDER_NOT_CONFIGURED"
    s = c.get(f"{PUB}/provider-status").json()["data"]
    assert s["delivery_verified"] is False and s["sms"]["mode"] == "NOT_CONFIGURED"


def test_local_dev_is_refused_in_production():
    base = dict(ENVIRONMENT="production", DEBUG=False, REFRESH_COOKIE_SECURE=True,
                SECRET_KEY="x" * 40 + "-unique-prod-secret", FIELD_ENCRYPTION_KEYS="k")
    with pytest.raises(ValueError):
        Settings(**base, SMS_PROVIDER="local_dev")
    with pytest.raises(ValueError):
        Settings(**base, EMAIL_VERIFICATION_PROVIDER="local_dev")
    with pytest.raises(ValueError):
        Settings(**base, OTP_LOCAL_DEV_OUTBOX_DIR="/tmp/x")
    with pytest.raises(ValueError):
        Settings(**{**base, "FIELD_ENCRYPTION_KEYS": ""})


def test_invitation_invalid_expired_and_rotated_are_generic_errors(env):
    c, S = env["client"], env["Session"]
    _, lh = leader_headers(env)
    t = invite_token(env, lh)
    assert c.post(f"{PUB}/invitation/inspect", json={"token": "x" * 43}).status_code == 400
    assert c.post(f"{LEAD}/invitation/rotate", headers=lh).status_code == 200
    r = c.post(f"{PUB}/invitation/inspect", json={"token": t})
    assert r.status_code == 400                                                           # old link is dead
    assert invite_token(env, lh) != t


def test_registration_token_is_required_and_not_transferable(env):
    c = env["client"]
    _, lh = leader_headers(env)
    t = invite_token(env, lh)
    rid1, th1 = start(env, t, 1)
    rid2, th2 = start(env, t, 2)
    assert c.get(f"{PUB}/{rid1}/status").status_code == 400
    assert c.get(f"{PUB}/{rid1}/status", headers=th2).status_code == 400       # other applicant's token
    assert c.get(f"{PUB}/{rid1}/status", headers=th1).status_code == 200


def test_leader_capacity_cap(env, monkeypatch):
    c = env["client"]
    monkeypatch.setattr(settings, "MEMBER_MAX_PER_LEADER", 2)
    _, lh = leader_headers(env)
    t = invite_token(env, lh)
    start(env, t, 1); start(env, t, 2)
    r = c.post(f"{PUB}/start", json=payload(t, 3))
    assert r.status_code == 409 and r.json()["error"]["code"] == "LEADER_CAPACITY_REACHED"
    d = c.get(f"{LEAD}/dashboard", headers=lh).json()["data"]
    assert d["assigned_customers"] == 2 and d["available_capacity"] == 0 and d["pending_registrations"] == 2


def test_leader_sees_only_own_records_and_no_sensitive_fields(env, monkeypatch):
    c = env["client"]
    monkeypatch.setattr(settings, "COLLECT_AADHAAR", True)
    monkeypatch.setattr(settings, "COLLECT_BANK_DETAILS", True)
    _, h1 = leader_headers(env, 1)
    _, h2 = leader_headers(env, 2)
    start(env, invite_token(env, h1), 1, aadhaar_number="234123412346", pan_number="ABCDE1234F",
          bank_account_number="001234567890", bank_ifsc="HDFC0001234", bank_name="HDFC")
    start(env, invite_token(env, h2), 2)
    r1 = c.get(LEAD, headers=h1)
    assert len(r1.json()["data"]) == 1
    assert len(c.get(LEAD, headers=h2).json()["data"]) == 1
    for banned in ("234123412346", "ABCDE1234F", "001234567890", "aadhaar", "bank", "pan"):
        assert banned not in r1.text.lower()


def test_sensitive_fields_rejected_when_not_legally_enabled(env):
    c = env["client"]
    _, lh = leader_headers(env)
    r = c.post(f"{PUB}/start", json=payload(invite_token(env, lh), 1, aadhaar_number="234123412346"))
    assert r.status_code == 422


def test_sensitive_fields_encrypted_at_rest_and_masked_for_admin(env, monkeypatch):
    c, S = env["client"], env["Session"]
    monkeypatch.setattr(settings, "COLLECT_AADHAAR", True)
    monkeypatch.setattr(settings, "COLLECT_BANK_DETAILS", True)
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh), 1, aadhaar_number="234123412346", pan_number="ABCDE1234F",
                    bank_account_number="001234567890", bank_ifsc="HDFC0001234", bank_name="HDFC")
    s = S(); row = s.get(MemberRegistration, __import__("uuid").UUID(rid))
    assert "234123412346" not in row.aadhaar_enc and row.aadhaar_enc.startswith("enc1:")
    assert "001234567890" not in row.bank_account_enc and "ABCDE1234F" not in row.pan_enc
    s.close()
    verify_both(env, rid, th); finish(env, rid, th)
    body = c.get(ADM, headers=env["admin"]).text
    assert "234123412346" not in body and "001234567890" not in body and "ABCDE1234F" not in body
    assert "XXXX XXXX 2346" in body
    assert c.post(f"{ADM}/{rid}/reveal-sensitive", headers=env["admin"]).status_code == 403   # ADMIN cannot reveal


def test_member_and_staff_cannot_use_leader_or_admin_endpoints(env):
    c = env["client"]
    for email, portal in (("p18member@sriramcity.com", "MEMBER"), ("p18staff@sriramcity.com", "STAFF")):
        h = {"Authorization": "Bearer " + env["token_for"](email, portal)}
        assert c.get(f"{LEAD}/dashboard", headers=h).status_code == 403
        assert c.get(ADM, headers=h).status_code == 403


def test_no_recruitment_or_reward_columns_exist():
    cols = {c.name for c in MemberRegistration.__table__.columns}
    assert "parent_registration_id" in cols  # placement parent only; it carries no reward or payment rule
    assert not {n for n in cols if any(k in n for k in ("sponsor", "upline", "commission", "reward", "incentive"))}
