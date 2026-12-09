"""Phase 17 — real authentication through the FastAPI app (TestClient + isolated SQLite DB).

Run from repo root:  python -m pytest backend/tests/test_phase17_auth_api.py -v
Every assertion below goes through /api/v1/auth/* and a few real guarded endpoints; nothing
is mocked except outbound e-mail delivery (the reset token is captured from that call).
"""
import logging
import os
import tempfile
import time
from datetime import datetime, timedelta, timezone
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from backend.app.core.database import Base, build_engine, get_db
from backend.app.core.security import create_access_token, get_password_hash, hash_token
from backend.app.main import app
from backend.app.models.auth import Role, User, UserProfile
from backend.app.models.auth_security import AuthRefreshToken, LoginAttempt, RevokedToken
from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.registration import RegistrationActivationToken
from backend.app.models.system import AuditLog
from backend.app.services import notification_delivery
from backend.scripts.seed_initial_roles import seed_roles_and_permissions

PW = "Phase17Passw0rd!"
LOGIN = "/api/v1/auth/login"


@pytest.fixture()
def env(monkeypatch):
    tmp = tempfile.NamedTemporaryFile(prefix="src_p17_", suffix=".db", delete=False)
    tmp.close()
    engine = build_engine(f"sqlite:///{tmp.name.replace(os.sep, '/')}")
    Session = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = Session()
    try:
        seed_roles_and_permissions(db)
    finally:
        db.close()

    def _override():
        s = Session()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override
    sent = []
    monkeypatch.setattr(notification_delivery, "send_password_reset",
                        lambda **kw: sent.append(kw) or True)
    client = TestClient(app)

    def make_user(email, roles, *, login_id=None, phone=None, active=True, verified=True, password=PW):
        s = Session()
        try:
            role_rows = s.query(Role).filter(Role.name.in_(roles)).all()
            assert {r.name for r in role_rows} == set(roles)
            u = User(email=email, phone=phone, full_name=f"Test {roles[0]}", hashed_password=get_password_hash(password),
                     is_active=active, is_verified=verified, roles=role_rows, login_id=login_id)
            s.add(u)
            s.flush()
            s.add(UserProfile(user_id=u.id))
            s.commit()
            return str(u.id)
        finally:
            s.close()

    def login(identifier, portal=None, password=PW):
        body = {"identifier": identifier, "password": password}
        if portal:
            body["portal"] = portal
        return client.post(LOGIN, json=body)

    def auth(token):
        return {"Authorization": f"Bearer {token}"}

    try:
        yield {"client": client, "Session": Session, "make_user": make_user, "login": login,
               "auth": auth, "sent": sent}
    finally:
        client.close()
        app.dependency_overrides.clear()
        engine.dispose()
        os.path.exists(tmp.name) and os.remove(tmp.name)


@pytest.fixture()
def four(env):
    ids = {
        "ADMIN": env["make_user"]("p17_admin@sriramcity.com", ["ADMIN"], login_id="ADM-001"),
        "LEADER": env["make_user"]("p17_leader@sriramcity.com", ["LEADER"], login_id="LDR-001"),
        "MEMBER": env["make_user"]("p17_member@sriramcity.com", ["MEMBER"], login_id="MEM-001"),
        "STAFF": env["make_user"]("p17_staff@sriramcity.com", ["STAFF"], login_id="EMP-001"),
    }
    return ids


# ------------------------------------------------------------------ happy path, all four roles
@pytest.mark.parametrize("portal,dash", [
    ("ADMIN", "/admin/dashboard"), ("LEADER", "/leader/dashboard"),
    ("MEMBER", "/member/dashboard"), ("STAFF", "/staff/dashboard"),
])
def test_each_portal_login_by_email_returns_matching_portal_and_dashboard(env, four, portal, dash):
    r = env["login"](f"p17_{portal.lower()}@sriramcity.com", portal)
    assert r.status_code == 200, r.text
    d = r.json()["data"]
    assert d["portal"] == portal and d["dashboard_path"] == dash
    assert d["access_token"] and d["refresh_token"] and d["expires_in"] > 0
    me = env["client"].get("/api/v1/auth/me", headers=env["auth"](d["access_token"]))
    assert me.status_code == 200
    assert me.json()["data"]["portal"] == portal
    assert me.json()["data"]["dashboard_path"] == dash


@pytest.mark.parametrize("portal,login_id", [
    ("ADMIN", "adm-001"), ("LEADER", "ldr-001"), ("MEMBER", "MEM-001"), ("STAFF", "emp-001"),
])
def test_login_with_assigned_login_id_is_case_insensitive(env, four, portal, login_id):
    assert env["login"](login_id, portal).status_code == 200


def test_login_accepts_mobile_with_or_without_india_country_code(env):
    env["make_user"]("p17_mobile@sriramcity.com", ["MEMBER"], phone="+91 98765 43210")
    assert env["login"]("9876543210", "MEMBER").status_code == 200
    assert env["login"]("+91-98765-43210", "MEMBER").status_code == 200


def test_login_id_falls_back_to_existing_business_codes(env):
    uid = env["make_user"]("p17_old_leader@sriramcity.com", ["LEADER"])      # no users.login_id yet
    s = env["Session"]()
    try:
        s.add(ChannelPartner(user_id=UUID(uid), partner_code="SRC-LDR-9001", rera_registration_number="TN/AG/9001",
                             pan_number="ABCDE1234F", verification_status="VERIFIED", is_active=True,
                             default_brokerage_rate=3))
        s.commit()
    except Exception:
        s.rollback()
        pytest.skip("ChannelPartner required columns changed; fallback covered by migration backfill test")
    finally:
        s.close()
    assert env["login"]("src-ldr-9001", "LEADER").status_code == 200


def test_legacy_email_field_and_missing_portal_still_work_and_resolve_own_portal(env, four):
    r = env["client"].post(LOGIN, json={"email": "p17_staff@sriramcity.com", "password": PW})
    assert r.status_code == 200 and r.json()["data"]["portal"] == "STAFF"


# ------------------------------------------------------------------ failures
def test_wrong_password_and_unknown_user_give_identical_generic_error(env, four):
    bad = env["login"]("p17_admin@sriramcity.com", "ADMIN", password="WrongPassw0rd!")
    unknown = env["login"]("nobody@sriramcity.com", "ADMIN")
    assert bad.status_code == unknown.status_code == 401
    assert bad.json()["error"]["message"] == unknown.json()["error"]["message"]
    assert "access_token" not in bad.text


def test_inactive_user_is_rejected_with_clear_message_only_after_correct_password(env):
    env["make_user"]("p17_off@sriramcity.com", ["STAFF"], active=False)
    ok_pw = env["login"]("p17_off@sriramcity.com", "STAFF")
    assert ok_pw.status_code == 401 and ok_pw.json()["error"]["code"] == "ACCOUNT_INACTIVE"
    assert "inactive" in ok_pw.json()["error"]["message"].lower()
    bad_pw = env["login"]("p17_off@sriramcity.com", "STAFF", password="WrongPassw0rd!")
    assert bad_pw.json()["error"]["code"] == "UNAUTHORIZED"       # no account-state disclosure


def test_pending_member_cannot_sign_in(env):
    env["make_user"]("p17_pending@sriramcity.com", ["MEMBER"], verified=False)
    r = env["login"]("p17_pending@sriramcity.com", "MEMBER")
    assert r.status_code == 401 and r.json()["error"]["code"] == "ACCOUNT_PENDING_APPROVAL"


ROLE_EMAIL = {"ADMIN": "p17_admin@sriramcity.com", "LEADER": "p17_leader@sriramcity.com",
              "MEMBER": "p17_member@sriramcity.com", "STAFF": "p17_staff@sriramcity.com"}


@pytest.mark.parametrize("own", ["ADMIN", "LEADER", "MEMBER", "STAFF"])
@pytest.mark.parametrize("target", ["ADMIN", "LEADER", "MEMBER", "STAFF"])
def test_role_mismatch_matrix_issues_no_token(env, four, own, target):
    r = env["login"](ROLE_EMAIL[own], target)
    if own == target:
        assert r.status_code == 200
    else:
        assert r.status_code == 403, (own, target, r.text)
        assert r.json()["error"]["code"] == "PORTAL_MISMATCH"
        assert "access_token" not in r.text and "refresh_token" not in r.text
        assert r.json()["error"]["details"]["eligible_portals"] == [own]


def test_admin_with_extra_roles_still_cannot_enter_other_portals(env):
    env["make_user"]("p17_dual@sriramcity.com", ["ADMIN", "LEADER", "MEMBER"])
    for portal in ("LEADER", "MEMBER", "STAFF"):
        assert env["login"]("p17_dual@sriramcity.com", portal).status_code == 403
    assert env["login"]("p17_dual@sriramcity.com", "ADMIN").status_code == 200


def test_account_without_portal_role_is_denied(env):
    s = env["Session"]()
    try:
        u = User(email="p17_norole@sriramcity.com", full_name="No Role", hashed_password=get_password_hash(PW),
                 is_active=True, is_verified=True, roles=[])
        s.add(u)
        s.commit()
    finally:
        s.close()
    r = env["login"]("p17_norole@sriramcity.com", "MEMBER")
    assert r.status_code == 403 and r.json()["error"]["code"] == "NO_PORTAL_ROLE"


def test_wrong_portal_attempts_do_not_lock_out_a_user_who_knows_the_password(env, four, monkeypatch):
    from backend.app.core.config import settings
    monkeypatch.setattr(settings, "LOGIN_MAX_FAILED_ATTEMPTS", 3)
    for _ in range(5):
        assert env["login"]("p17_staff@sriramcity.com", "ADMIN").status_code == 403
    assert env["login"]("p17_staff@sriramcity.com", "STAFF").status_code == 200


def test_invalid_portal_value_is_a_validation_error(env, four):
    r = env["login"]("p17_admin@sriramcity.com", "SUPERUSER")
    assert r.status_code == 422


def test_lockout_after_repeated_failures_applies_even_with_correct_password(env, four, monkeypatch):
    from backend.app.core.config import settings
    monkeypatch.setattr(settings, "LOGIN_MAX_FAILED_ATTEMPTS", 3)
    for _ in range(3):
        assert env["login"]("p17_member@sriramcity.com", "MEMBER", password="WrongPassw0rd!").status_code == 401
    blocked = env["login"]("p17_member@sriramcity.com", "MEMBER")
    assert blocked.status_code == 429 and blocked.json()["error"]["code"] == "TOO_MANY_ATTEMPTS"
    # unknown identifiers throttle identically (no enumeration through the lockout)
    for _ in range(3):
        env["login"]("ghost@sriramcity.com", "MEMBER")
    assert env["login"]("ghost@sriramcity.com", "MEMBER").status_code == 429


# ------------------------------------------------------------------ unauthorized API access
ADMIN_ONLY = [
    ("get", "/api/v1/auth/roles"),
    ("get", "/api/v1/auth/users"),
    ("get", "/api/v1/employees"),
    ("get", "/api/v1/membership/schemes"),
]


@pytest.mark.parametrize("role", ["LEADER", "MEMBER", "STAFF"])
@pytest.mark.parametrize("method,path", ADMIN_ONLY)
def test_non_admin_tokens_cannot_call_admin_apis(env, four, role, method, path):
    token = env["login"](ROLE_EMAIL[role], role).json()["data"]["access_token"]
    assert getattr(env["client"], method)(path, headers=env["auth"](token)).status_code == 403


def test_non_admin_cannot_change_roles_or_verification(env, four):
    staff = env["login"](ROLE_EMAIL["STAFF"], "STAFF").json()["data"]["access_token"]
    uid = four["MEMBER"]
    c = env["client"]
    assert c.patch(f"/api/v1/auth/users/{uid}/role", params={"role_name": "ADMIN"}, headers=env["auth"](staff)).status_code == 403
    assert c.patch(f"/api/v1/auth/users/{uid}/verification", params={"is_verified": False}, headers=env["auth"](staff)).status_code == 403


@pytest.mark.parametrize("method,path", ADMIN_ONLY)
def test_no_token_or_garbage_token_is_401(env, four, method, path):
    c = env["client"]
    assert getattr(c, method)(path).status_code == 401
    assert getattr(c, method)(path, headers={"Authorization": "Bearer not.a.jwt"}).status_code == 401


def test_admin_token_reaches_admin_apis(env, four):
    token = env["login"](ROLE_EMAIL["ADMIN"], "ADMIN").json()["data"]["access_token"]
    assert env["client"].get("/api/v1/auth/roles", headers=env["auth"](token)).status_code == 200


def test_token_cannot_be_upgraded_by_editing_claims(env, four):
    """A forged token (wrong signature) with an admin portal/roles claim is rejected."""
    import jwt as pyjwt
    forged = pyjwt.encode({"sub": four["STAFF"], "portal": "ADMIN", "roles": ["ADMIN"], "typ": "access",
                           "exp": int(time.time()) + 600, "iat": int(time.time())}, "wrong-secret", algorithm="HS256")
    assert env["client"].get("/api/v1/auth/roles", headers=env["auth"](forged)).status_code == 401


def test_validly_signed_token_with_admin_claim_for_staff_user_is_still_forbidden(env, four):
    """Authorization is derived from the DB, not from claims inside the JWT."""
    t = create_access_token(subject=four["STAFF"], claims={"portal": "ADMIN", "roles": ["ADMIN"]})
    r = env["client"].get("/api/v1/auth/roles", headers=env["auth"](t))
    assert r.status_code == 401        # portal claim not eligible for this user -> session rejected


def test_dual_role_admin_account_cannot_hold_a_leader_portal_session(env):
    env["make_user"]("p17_dual2@sriramcity.com", ["ADMIN", "LEADER"])
    s = env["Session"]()
    uid = str(s.query(User).filter(User.email == "p17_dual2@sriramcity.com").first().id)
    s.close()
    t = create_access_token(subject=uid, claims={"portal": "LEADER"})
    # portal LEADER is not eligible for an admin-family account -> rejected outright
    assert env["client"].get("/api/v1/auth/roles", headers=env["auth"](t)).status_code == 401


def test_role_change_after_login_invalidates_old_admin_session(env, four):
    token = env["login"](ROLE_EMAIL["ADMIN"], "ADMIN").json()["data"]["access_token"]
    assert env["client"].get("/api/v1/auth/roles", headers=env["auth"](token)).status_code == 200
    s = env["Session"]()
    try:
        u = s.query(User).filter(User.id == UUID(four["ADMIN"])).first()
        u.roles = [s.query(Role).filter(Role.name == "STAFF").first()]
        s.commit()
    finally:
        s.close()
    assert env["client"].get("/api/v1/auth/roles", headers=env["auth"](token)).status_code == 401


def test_deactivated_user_loses_access_immediately(env, four):
    token = env["login"](ROLE_EMAIL["STAFF"], "STAFF").json()["data"]["access_token"]
    s = env["Session"]()
    try:
        s.query(User).filter(User.id == UUID(four["STAFF"])).first().is_active = False
        s.commit()
    finally:
        s.close()
    assert env["client"].get("/api/v1/auth/me", headers=env["auth"](token)).status_code == 403


# ------------------------------------------------------------------ expiry, refresh, logout
def test_expired_access_token_is_rejected(env, four):
    t = create_access_token(subject=four["STAFF"], claims={"portal": "STAFF"}, expires_delta=timedelta(seconds=-5))
    assert env["client"].get("/api/v1/auth/me", headers=env["auth"](t)).status_code == 401


def test_refresh_rotates_and_replay_of_old_token_revokes_the_session(env, four):
    d = env["login"](ROLE_EMAIL["LEADER"], "LEADER").json()["data"]
    c = env["client"]
    r1 = c.post("/api/v1/auth/refresh", json={"refresh_token": d["refresh_token"]})
    assert r1.status_code == 200
    n = r1.json()["data"]
    assert n["refresh_token"] != d["refresh_token"] and n["portal"] == "LEADER"
    assert c.get("/api/v1/auth/me", headers=env["auth"](n["access_token"])).status_code == 200
    # replaying the already-rotated token = theft signal
    replay = c.post("/api/v1/auth/refresh", json={"refresh_token": d["refresh_token"]})
    assert replay.status_code == 401
    # ...which also kills the legitimately rotated successor
    assert c.post("/api/v1/auth/refresh", json={"refresh_token": n["refresh_token"]}).status_code == 401
    s = env["Session"]()
    try:
        assert s.query(AuditLog).filter(AuditLog.action == "REFRESH_REUSE_DETECTED").count() == 1
    finally:
        s.close()


def test_expired_refresh_token_is_rejected(env, four):
    d = env["login"](ROLE_EMAIL["MEMBER"], "MEMBER").json()["data"]
    s = env["Session"]()
    try:
        row = s.query(AuthRefreshToken).filter(AuthRefreshToken.token_hash == hash_token(d["refresh_token"])).first()
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        s.commit()
    finally:
        s.close()
    assert env["client"].post("/api/v1/auth/refresh", json={"refresh_token": d["refresh_token"]}).status_code == 401


def test_logout_revokes_access_and_refresh_tokens(env, four):
    d = env["login"](ROLE_EMAIL["STAFF"], "STAFF").json()["data"]
    c = env["client"]
    out = c.post("/api/v1/auth/logout", json={"refresh_token": d["refresh_token"]}, headers=env["auth"](d["access_token"]))
    assert out.status_code == 200
    assert c.get("/api/v1/auth/me", headers=env["auth"](d["access_token"])).status_code == 401
    assert c.post("/api/v1/auth/refresh", json={"refresh_token": d["refresh_token"]}).status_code == 401
    s = env["Session"]()
    try:
        assert s.query(RevokedToken).count() == 1
    finally:
        s.close()
    # logout is idempotent and never errors for a dead session
    assert c.post("/api/v1/auth/logout").status_code == 200


# ------------------------------------------------------------------ password reset
def _request_reset(env, identifier):
    return env["client"].post("/api/v1/auth/forgot-password", json={"identifier": identifier})


def test_forgot_password_response_is_identical_for_known_and_unknown_accounts(env, four):
    a = _request_reset(env, "p17_member@sriramcity.com")
    b = _request_reset(env, "nobody@sriramcity.com")
    assert a.status_code == b.status_code == 200 and a.json() == b.json()
    assert len(env["sent"]) == 1 and env["sent"][0]["to_email"] == "p17_member@sriramcity.com"


def test_reset_flow_end_to_end_revokes_old_sessions_and_password(env, four):
    old = env["login"](ROLE_EMAIL["MEMBER"], "MEMBER").json()["data"]
    time.sleep(1.1)      # access-token iat has 1-second resolution
    _request_reset(env, "MEM-001")
    token = env["sent"][-1]["token"]
    new_pw = "BrandNewPassw0rd!"
    r = env["client"].post("/api/v1/auth/reset-password", json={"token": token, "new_password": new_pw})
    assert r.status_code == 200, r.text
    assert env["login"](ROLE_EMAIL["MEMBER"], "MEMBER", password=PW).status_code == 401
    assert env["login"](ROLE_EMAIL["MEMBER"], "MEMBER", password=new_pw).status_code == 200
    assert env["client"].get("/api/v1/auth/me", headers=env["auth"](old["access_token"])).status_code == 401
    assert env["client"].post("/api/v1/auth/refresh", json={"refresh_token": old["refresh_token"]}).status_code == 401


def test_reset_token_is_single_use_expires_and_rejects_weak_password(env, four):
    _request_reset(env, ROLE_EMAIL["STAFF"])
    token = env["sent"][-1]["token"]
    c = env["client"]
    assert c.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "alllettersnodigits"}).status_code == 422
    assert c.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "GoodNewPassw0rd!"}).status_code == 200
    assert c.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "AnotherPassw0rd!"}).status_code == 400
    _request_reset(env, ROLE_EMAIL["STAFF"])
    token2 = env["sent"][-1]["token"]
    s = env["Session"]()
    try:
        row = s.query(RegistrationActivationToken).filter(RegistrationActivationToken.token_hash == hash_token(token2)).first()
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        s.commit()
    finally:
        s.close()
    assert c.post("/api/v1/auth/reset-password", json={"token": token2, "new_password": "ThirdPassw0rd!!"}).status_code == 400


def test_reset_token_is_not_usable_as_a_membership_activation_token(env, four):
    _request_reset(env, ROLE_EMAIL["MEMBER"])
    token = env["sent"][-1]["token"]
    r = env["client"].post("/api/v1/membership/activate", json={"token": token, "password": "Whatever123456!"})
    assert r.status_code in (400, 409, 410, 422)
    assert env["login"](ROLE_EMAIL["MEMBER"], "MEMBER", password="Whatever123456!").status_code == 401


# ------------------------------------------------------------------ password handling
def test_passwords_are_stored_only_as_hashes_and_tokens_only_as_digests(env, four):
    d = env["login"](ROLE_EMAIL["ADMIN"], "ADMIN").json()["data"]
    _request_reset(env, ROLE_EMAIL["ADMIN"])
    s = env["Session"]()
    try:
        for u in s.query(User).all():
            assert u.hashed_password != PW and PW not in u.hashed_password
            assert u.hashed_password.startswith(("$argon2", "$scrypt$"))
        assert s.query(AuthRefreshToken).filter(AuthRefreshToken.token_hash == d["refresh_token"]).count() == 0
        assert s.query(RegistrationActivationToken).filter(
            RegistrationActivationToken.token_hash == env["sent"][-1]["token"]).count() == 0
        blob = " ".join(str(a.new_values) for a in s.query(AuditLog).all())
        assert PW not in blob and d["refresh_token"] not in blob and d["access_token"] not in blob
    finally:
        s.close()


def test_failed_logins_and_validation_errors_never_write_the_password_to_logs(env, four, caplog):
    secret = "Sup3rSecretLogPassw0rd!"
    with caplog.at_level(logging.DEBUG):
        env["client"].post(LOGIN, json={"identifier": "p17_admin@sriramcity.com", "password": secret, "portal": "NOPE"})
        env["client"].post(LOGIN, json={"password": secret})                       # identifier missing
        env["login"]("p17_admin@sriramcity.com", "ADMIN", password=secret)       # wrong password
        env["client"].post("/api/v1/auth/reset-password", json={"token": "x" * 30, "new_password": secret + "{"})
    assert secret not in caplog.text
    r = env["client"].post(LOGIN, json={"password": secret})
    assert r.status_code == 422 and secret not in r.text


def test_login_audit_trail_records_success_and_failure_without_secrets(env, four):
    env["login"](ROLE_EMAIL["ADMIN"], "ADMIN", password="WrongPassw0rd!")
    env["login"](ROLE_EMAIL["ADMIN"], "ADMIN")
    s = env["Session"]()
    try:
        actions = [a.action for a in s.query(AuditLog).order_by(AuditLog.created_at.asc()).all()]
        assert "LOGIN_FAILED" in actions and "LOGIN" in actions
        assert s.query(LoginAttempt).filter(LoginAttempt.identifier_hash.like("%@%")).count() == 0   # hashed, never raw
    finally:
        s.close()


# ------------------------------------------------------------------ browser cookie transport
COOKIE_HDR = {"X-Auth-Transport": "cookie"}


def _cookie_login(env, portal="MEMBER"):
    body = {"identifier": ROLE_EMAIL[portal], "password": PW, "portal": portal}
    return env["client"].post(LOGIN, json=body, headers=COOKIE_HDR)


def test_cookie_login_sets_httponly_cookie_and_keeps_token_out_of_body(env, four):
    r = _cookie_login(env)
    assert r.status_code == 200, r.text
    assert r.json()["data"]["refresh_token"] is None
    set_cookie = r.headers.get("set-cookie", "")
    assert "sr_refresh=" in set_cookie and "HttpOnly" in set_cookie
    assert "samesite=strict" in set_cookie.lower() and "Path=/api/v1/auth" in set_cookie


def test_cookie_refresh_rotates_cookie_without_body(env, four):
    first = _cookie_login(env)
    old_cookie = env["client"].cookies.get("sr_refresh", path="/api/v1/auth")
    assert old_cookie
    r = env["client"].post("/api/v1/auth/refresh", headers=COOKIE_HDR)
    assert r.status_code == 200, r.text
    assert r.json()["data"]["refresh_token"] is None and r.json()["data"]["access_token"]
    assert env["client"].cookies.get("sr_refresh", path="/api/v1/auth") != old_cookie
    assert first.json()["data"]["access_token"] != r.json()["data"]["access_token"]


def test_cookie_is_ignored_without_the_transport_header(env, four):
    _cookie_login(env)
    # no X-Auth-Transport header = not a cooperating browser client: cookie must not be honoured
    assert env["client"].post("/api/v1/auth/refresh").status_code == 401


def test_cookie_refresh_replay_clears_cookie_and_revokes_family(env, four):
    _cookie_login(env)
    c = env["client"]
    stale = c.cookies.get("sr_refresh", path="/api/v1/auth")
    assert c.post("/api/v1/auth/refresh", headers=COOKIE_HDR).status_code == 200
    c.cookies.clear()
    c.cookies.set("sr_refresh", stale, path="/api/v1/auth")
    bad = c.post("/api/v1/auth/refresh", headers=COOKIE_HDR)
    assert bad.status_code == 401
    assert "sr_refresh=" in bad.headers.get("set-cookie", "")  # deletion cookie sent


def test_cookie_logout_revokes_session_and_clears_cookie(env, four):
    d = _cookie_login(env).json()["data"]
    c = env["client"]
    out = c.post("/api/v1/auth/logout", headers={**COOKIE_HDR, **env["auth"](d["access_token"])})
    assert out.status_code == 200
    assert "sr_refresh=" in out.headers.get("set-cookie", "")
    assert c.post("/api/v1/auth/refresh", headers=COOKIE_HDR).status_code == 401
    assert c.get("/api/v1/auth/me", headers=env["auth"](d["access_token"])).status_code == 401
