"""Exercise every Phase 15 synthetic account against the real FastAPI login API."""
from __future__ import annotations

import csv
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
db_path = Path(os.environ.get("PHASE15_QA_DB", ""))
if not db_path.is_absolute() or not db_path.is_file() or "backend/qa" not in db_path.as_posix():
    raise SystemExit("PHASE15_QA_DB must identify the isolated backend/qa SQLite file.")
os.environ["DATABASE_URL"] = f"sqlite:///{db_path.as_posix()}"
os.environ["ENVIRONMENT"] = "test"

import jwt  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from backend.app.core.database import SessionLocal  # noqa: E402
from backend.app.core.security import create_access_token  # noqa: E402
from backend.app.main import app  # noqa: E402
from backend.app.models.auth import User  # noqa: E402

credentials = ROOT / "docs" / "rework" / "phase15" / "QA_LOGIN_CREDENTIALS.csv"
with credentials.open(encoding="utf-8-sig", newline="") as source:
    rows = list(csv.DictReader(source))
if len(rows) != 162 or len({r["login"] for r in rows}) != 162 or len({r["password"] for r in rows}) != 162:
    raise SystemExit("Credential file failed account count/uniqueness checks.")

expected = {"ADMIN": "ADMIN", "STAFF": "STAFF", "LEADER": "LEADER", "MEMBER": "MEMBER"}
login_passes = 0
with TestClient(app) as client:
    for account in rows:
        response = client.post("/api/v1/auth/login", json={"email": account["login"], "password": account["password"]})
        if response.status_code != 200:
            raise RuntimeError(f"Login failed for synthetic {account['role']} account #{login_passes + 1}: HTTP {response.status_code}")
        body = response.json()
        user_data = body.get("data", {}).get("user", {})
        role_names = {role["name"] for role in user_data.get("roles", [])}
        if expected[account["role"]] not in role_names:
            raise RuntimeError(f"Incorrect role from API for synthetic {account['role']} account #{login_passes + 1}")
        me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {body['data']['access_token']}"})
        if me.status_code != 200:
            raise RuntimeError(f"Authenticated profile request failed for {account['role']} account")
        login_passes += 1

    bad = client.post("/api/v1/auth/login", json={"email": rows[0]["login"], "password": "incorrect-phase15-password"})
    if bad.status_code != 401:
        raise RuntimeError(f"Wrong password should be rejected, got HTTP {bad.status_code}")
    admin_login = client.post("/api/v1/auth/login", json={"email": rows[0]["login"], "password": rows[0]["password"]}).json()
    staff_login = client.post("/api/v1/auth/login", json={"email": rows[1]["login"], "password": rows[1]["password"]}).json()
    if client.get("/api/v1/auth/roles", headers={"Authorization": f"Bearer {staff_login['data']['access_token']}"}).status_code != 403:
        raise RuntimeError("Staff was not denied admin role-management API")
    if client.get("/api/v1/auth/roles", headers={"Authorization": f"Bearer {admin_login['data']['access_token']}"}).status_code != 200:
        raise RuntimeError("Admin role-management API access failed")
    expired = create_access_token("phase15-expired", expires_delta=__import__("datetime").timedelta(seconds=-2))
    if client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired}"}).status_code != 401:
        raise RuntimeError("Expired token was not rejected")

    db = SessionLocal()
    try:
        member = db.query(User).filter(User.email == next(r["login"] for r in rows if r["role"] == "MEMBER")).one()
        member.is_verified = False
        db.commit()
        pending = client.post("/api/v1/auth/login", json={"email": member.email, "password": next(r["password"] for r in rows if r["login"] == member.email)})
        if pending.status_code != 401:
            raise RuntimeError("Unverified member was not denied login")
        member.is_verified = True
        db.commit()
        member.is_active = False
        db.commit()
        inactive = client.post("/api/v1/auth/login", json={"email": member.email, "password": next(r["password"] for r in rows if r["login"] == member.email)})
        if inactive.status_code != 401:
            raise RuntimeError("Inactive member was not denied login")
        member.is_active = True
        db.commit()
    finally:
        db.close()

print(f"PASS: {login_passes}/162 synthetic QA accounts authenticated through the actual FastAPI login endpoint and /auth/me.")
print("PASS: wrong password, pending Member, inactive account, expired JWT and Staff-to-Admin API denial.")
