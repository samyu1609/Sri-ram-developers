"""Phase 27 part 1: Leader first-login steps - confirm details, mobile SMS code, e-mail code, then password.

Run:  pytest backend/tests/test_phase27_leader_activation_steps.py
"""
import re
from pathlib import Path

import pytest

from backend.app.core.config import settings
from backend.app.models.system import AuditLog
from phase18_support import BASE, PW, p18  # noqa: F401

ACT = "/api/v1/leader-activation"
GOOD_PW = "Kestrel7-Harbour-Quartz9"


@pytest.fixture()
def env(p18, monkeypatch):
    monkeypatch.setattr(settings, "LEADER_ACTIVATION_REQUIRE_EMAIL_CODE", True)
    monkeypatch.setattr(settings, "LEADER_ACTIVATION_REQUIRE_DETAILS_CONFIRM", True)
    return p18


def _code(channel, destination):
    safe = re.sub(r"[^A-Za-z0-9_.-]", "_", destination)
    text = (Path(settings.OTP_LOCAL_DEV_OUTBOX_DIR) / f"{channel}_{safe}.txt").read_text(encoding="utf-8")
    return re.search(r"otp=(\d+)", text).group(1)


def _start(env, n):
    c = env["client"]
    d = env["create"](n)
    assert c.post(f"{BASE}/{d['id']}/kyc", json={"decision": "VERIFIED"}, headers=env["admin"]).status_code == 200
    assert c.post(f"{BASE}/{d['id']}/send-activation", headers=env["admin"]).status_code == 200
    return d, env["mails"][-1]["token"]


def _verify_mobile(env, d, tok):
    c = env["client"]
    assert c.post(f"{ACT}/otp/send", json={"token": tok}).status_code == 200
    r = c.post(f"{ACT}/otp/verify", json={"token": tok, "code": _code("MOBILE", d["mobile"])})
    assert r.status_code == 200, r.text


def _verify_email(env, d, tok):
    c = env["client"]
    sent = c.post(f"{ACT}/email-code/send", json={"token": tok})
    assert sent.status_code == 200, sent.text
    r = c.post(f"{ACT}/email-code/verify", json={"token": tok, "code": _code("EMAIL", d["email"])})
    assert r.status_code == 200, r.text


def _complete(env, tok):
    return env["client"].post(f"{ACT}/complete", json={"token": tok, "password": GOOD_PW, "confirm_password": GOOD_PW})


def test_password_is_blocked_until_every_step_is_done_in_any_order(env):
    c = env["client"]
    d, tok = _start(env, 1)
    assert _complete(env, tok).status_code == 409                      # nothing verified yet
    _verify_mobile(env, d, tok)
    r = _complete(env, tok)
    assert r.status_code == 409 and r.json()["error"]["code"] == "VERIFY_EMAIL_FIRST"
    _verify_email(env, d, tok)
    r = _complete(env, tok)
    assert r.status_code == 409 and r.json()["error"]["code"] == "CONFIRM_DETAILS_FIRST"
    assert c.post(f"{ACT}/details/confirm", json={"token": tok, "confirmed": True}).status_code == 200
    ok = _complete(env, tok)
    assert ok.status_code == 200, ok.text
    lg = env["login"](d["login_id"], "LEADER", GOOD_PW)
    assert lg.status_code == 200 and lg.json()["data"]["portal"] == "LEADER"


def test_inspect_reports_progress_and_never_leaks_raw_identifiers(env):
    c = env["client"]
    d, tok = _start(env, 2)
    info = c.post(f"{ACT}/inspect", json={"token": tok}).json()["data"]
    assert info["mobile_verified"] is False and info["email_verified"] is False and info["details_confirmed"] is False
    assert info["requires"] == {"email_code": True, "details_confirm": True}
    assert info["details"]["city"] == "Erode" and info["details"]["pan_masked"]
    raw = c.post(f"{ACT}/inspect", json={"token": tok}).text
    assert "ABCDE0002F" not in raw and "leader2@example.com" not in raw     # PAN and e-mail are masked
    _verify_email(env, d, tok)
    c.post(f"{ACT}/details/confirm", json={"token": tok, "confirmed": True})
    info = c.post(f"{ACT}/inspect", json={"token": tok}).json()["data"]
    assert info["email_verified"] is True and info["details_confirmed"] is True and info["mobile_verified"] is False


def test_wrong_email_code_is_rejected_and_does_not_verify(env):
    c = env["client"]
    d, tok = _start(env, 3)
    assert c.post(f"{ACT}/email-code/send", json={"token": tok}).status_code == 200
    real = _code("EMAIL", d["email"])
    wrong = "000000" if real != "000000" else "111111"
    r = c.post(f"{ACT}/email-code/verify", json={"token": tok, "code": wrong})
    assert r.status_code == 400 and r.json()["error"]["code"] == "OTP_INVALID"
    assert c.post(f"{ACT}/inspect", json={"token": tok}).json()["data"]["email_verified"] is False
    assert c.post(f"{ACT}/email-code/verify", json={"token": tok, "code": real}).status_code == 200
    assert c.post(f"{ACT}/inspect", json={"token": tok}).json()["data"]["email_verified"] is True


def test_email_and_mobile_codes_are_independent(env):
    c = env["client"]
    d, tok = _start(env, 4)
    assert c.post(f"{ACT}/otp/send", json={"token": tok}).status_code == 200
    assert c.post(f"{ACT}/email-code/send", json={"token": tok}).status_code == 200     # must not burn the mobile code
    mobile_code, email_code = _code("MOBILE", d["mobile"]), _code("EMAIL", d["email"])
    # a code for one channel never verifies the other
    swapped = c.post(f"{ACT}/email-code/verify", json={"token": tok, "code": mobile_code})
    if mobile_code != email_code:
        assert swapped.status_code == 400
    assert c.post(f"{ACT}/otp/verify", json={"token": tok, "code": mobile_code}).status_code == 200
    assert c.post(f"{ACT}/email-code/verify", json={"token": tok, "code": email_code}).status_code == 200


def test_confirm_details_needs_explicit_yes_and_only_the_address_can_change(env):
    c = env["client"]
    d, tok = _start(env, 5)
    assert c.post(f"{ACT}/details/confirm", json={"token": tok, "confirmed": False}).status_code == 422
    assert c.post(f"{ACT}/details/confirm", json={"token": tok, "confirmed": True, "pan_number": "ZZZZZ9999Z"}).status_code == 422
    assert c.post(f"{ACT}/details/confirm", json={"token": tok, "confirmed": True, "email": "x@example.com"}).status_code == 422
    assert c.post(f"{ACT}/details/confirm", json={"token": tok, "confirmed": True, "postal_code": "12"}).status_code == 422
    r = c.post(f"{ACT}/details/confirm", json={"token": tok, "confirmed": True, "address_line1": "99 New Garden Road", "city": "Salem"})
    assert r.status_code == 200 and r.json()["data"]["changed_fields"] == ["address_line1", "city"]
    got = c.get(f"{BASE}/{d['id']}", headers=env["admin"]).json()["data"]
    assert got["address_line1"] == "99 New Garden Road" and got["city"] == "Salem" and got["pan_masked"]
    S = env["Session"]()
    try:
        assert S.query(AuditLog).filter(AuditLog.action == "LEADER_DETAILS_CONFIRMED").count() == 1
    finally:
        S.close()


def test_email_code_needs_a_valid_link_and_respects_cooldown(env, monkeypatch):
    c = env["client"]
    d, tok = _start(env, 6)
    assert c.post(f"{ACT}/email-code/send", json={"token": "x" * 40}).status_code == 400
    monkeypatch.setattr(settings, "OTP_RESEND_COOLDOWN_SECONDS", 60)
    assert c.post(f"{ACT}/email-code/send", json={"token": tok}).status_code == 200
    again = c.post(f"{ACT}/email-code/send", json={"token": tok})
    assert again.status_code == 429 and again.json()["error"]["code"] == "OTP_COOLDOWN"


def test_email_step_unavailable_when_no_provider_configured(env, monkeypatch):
    d, tok = _start(env, 7)
    monkeypatch.setattr(settings, "EMAIL_VERIFICATION_PROVIDER", "")
    r = env["client"].post(f"{ACT}/email-code/send", json={"token": tok})
    assert r.status_code == 503 and r.json()["error"]["code"] == "EMAIL_PROVIDER_NOT_CONFIGURED"


def test_new_steps_can_be_switched_off_and_old_flow_still_works(env, monkeypatch):
    monkeypatch.setattr(settings, "LEADER_ACTIVATION_REQUIRE_EMAIL_CODE", False)
    monkeypatch.setattr(settings, "LEADER_ACTIVATION_REQUIRE_DETAILS_CONFIRM", False)
    d, tok = _start(env, 8)
    _verify_mobile(env, d, tok)
    assert _complete(env, tok).status_code == 200
    got = env["client"].get(f"{BASE}/{d['id']}", headers=env["admin"]).json()["data"]
    assert got["status"] == "ACTIVE" and got["email_verified_at"]
