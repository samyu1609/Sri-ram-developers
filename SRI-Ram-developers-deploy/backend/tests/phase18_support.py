"""Shared fixtures for Phase 18 tests (isolated SQLite file DB, real FastAPI app, mail captured)."""
import os
import re
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import settings
from backend.app.core.database import Base, build_engine, get_db
from backend.app.core.security import get_password_hash
from backend.app.main import app
from backend.app.models.auth import Role, User, UserProfile
from backend.app.services import notification_delivery
from backend.scripts.seed_initial_roles import seed_roles_and_permissions

PW = "Phase18Passw0rd!x"
BASE = "/api/v1/admin/leaders"


def leader_payload(n=1, **over):
    body = {
        "full_name": f"Test Leader {n}", "email": f"leader{n}@example.com", "mobile": f"98765{n:05d}",
        "address_line1": f"{n} Test Street", "city": "Erode", "state": "Tamil Nadu", "postal_code": "638001",
        "business_name": f"Test Realty {n}", "business_type": "PROPRIETORSHIP", "pan_number": f"ABCDE{n:04d}F",
    }
    body.update(over)
    return body


def verify_leader_mobile(client, token, mobile, outbox):
    assert client.post("/api/v1/leader-activation/otp/send", json={"token": token}).status_code == 200
    safe = re.sub(r"[^A-Za-z0-9_.-]", "_", mobile)
    text = (Path(outbox.name if hasattr(outbox, "name") else outbox) / f"MOBILE_{safe}.txt").read_text(encoding="utf-8")
    code = re.search(r"otp=(\d+)", text).group(1)
    verified = client.post("/api/v1/leader-activation/otp/verify", json={"token": token, "code": code})
    assert verified.status_code == 200, verified.text


@pytest.fixture()
def p18(monkeypatch):
    tmp = tempfile.NamedTemporaryFile(prefix="src_p18_", suffix=".db", delete=False)
    tmp.close()
    engine = build_engine(f"sqlite:///{tmp.name.replace(os.sep, '/')}")
    Session = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    s = Session()
    try:
        seed_roles_and_permissions(s)
    finally:
        s.close()

    outbox = tempfile.TemporaryDirectory(prefix="src_p18_otp_")
    monkeypatch.setattr(settings, "ENVIRONMENT", "test")
    monkeypatch.setattr(settings, "SMS_PROVIDER", "local_dev")
    monkeypatch.setattr(settings, "OTP_LOCAL_DEV_OUTBOX_DIR", outbox.name)
    monkeypatch.setattr(settings, "OTP_RESEND_COOLDOWN_SECONDS", 0)
    # Part 4B gate is production-default ON; older suites exercise activation, so they start with it OFF.
    monkeypatch.setattr(settings, "LEADER_FEE_REQUIRED", False)
    # Email-code + details-confirm steps are production-default ON; the older suites predate them.
    monkeypatch.setattr(settings, "LEADER_ACTIVATION_REQUIRE_EMAIL_CODE", False)
    monkeypatch.setattr(settings, "LEADER_ACTIVATION_REQUIRE_DETAILS_CONFIRM", False)
    monkeypatch.setattr(settings, "EMAIL_VERIFICATION_PROVIDER", "local_dev")

    def _override():
        sess = Session()
        try:
            yield sess
        finally:
            sess.close()

    app.dependency_overrides[get_db] = _override
    mails = []
    monkeypatch.setattr(notification_delivery, "send_leader_activation",
                        lambda **kw: mails.append(kw) or "SENT")
    monkeypatch.setattr(settings, "LEADER_RESEND_COOLDOWN_SECONDS", 0)
    client = TestClient(app)

    def make_user(email, roles, *, login_id=None, active=True, password=PW):
        sess = Session()
        try:
            rows = sess.query(Role).filter(Role.name.in_(roles)).all()
            u = User(email=email, full_name=f"Test {roles[0]}", hashed_password=get_password_hash(password),
                     is_active=active, is_verified=True, roles=rows, login_id=login_id)
            sess.add(u)
            sess.flush()
            sess.add(UserProfile(user_id=u.id))
            sess.commit()
            return str(u.id)
        finally:
            sess.close()

    def login(identifier, portal, password=PW):
        return client.post("/api/v1/auth/login", json={"identifier": identifier, "password": password, "portal": portal})

    def token_for(email, portal):
        r = login(email, portal)
        assert r.status_code == 200, r.text
        return r.json()["data"]["access_token"]

    make_user("p18admin@sriramcity.com", ["ADMIN"], login_id="ADM-P18")
    make_user("p18leader@sriramcity.com", ["LEADER"], login_id="LDR-P18")
    make_user("p18member@sriramcity.com", ["MEMBER"], login_id="MEM-P18")
    make_user("p18staff@sriramcity.com", ["STAFF"], login_id="EMP-P18")
    admin = {"Authorization": "Bearer " + token_for("p18admin@sriramcity.com", "ADMIN")}

    def create(n=1, **over):
        r = client.post(BASE, json=leader_payload(n, **over), headers=admin)
        assert r.status_code == 201, r.text
        return r.json()["data"]

    def make_active(n=1):
        """Create -> verify KYC -> send link -> Leader activates. Returns (leader, password)."""
        d = create(n)
        assert client.post(f"{BASE}/{d['id']}/kyc", json={"decision": "VERIFIED"}, headers=admin).status_code == 200
        assert client.post(f"{BASE}/{d['id']}/send-activation", headers=admin).status_code == 200
        from phase18_support import verify_leader_mobile
        # Read the active configured outbox. Phase 19 redirects it to pytest's
        # workspace-local tmp_path, while this helper's original TemporaryDirectory
        # remains alive for the fixture's lifetime.
        verify_leader_mobile(client, mails[-1]["token"], d["mobile"], settings.OTP_LOCAL_DEV_OUTBOX_DIR)
        pw = f"Kestrel{n}-Harbour-Quartz9"
        r = client.post("/api/v1/leader-activation/complete",
                        json={"token": mails[-1]["token"], "password": pw, "confirm_password": pw})
        assert r.status_code == 200, r.text
        return d, pw

    try:
        yield {"client": client, "Session": Session, "engine": engine, "admin": admin, "mails": mails, "outbox": outbox,
               "create": create, "make_active": make_active, "make_user": make_user, "login": login, "token_for": token_for}
    finally:
        client.close()
        app.dependency_overrides.clear()
        engine.dispose()
        os.path.exists(tmp.name) and os.remove(tmp.name)
        outbox.cleanup()
