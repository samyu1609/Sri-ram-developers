"""Phase 23 - create an isolated, synthetic, QA_ONLY dataset in a NEW local SQLite file.

  python -m backend.scripts.phase23_qa.seed --scenario full    # 1 Admin + 1 Staff + 32 Leaders + 32x128 Members = 4,130
  python -m backend.scripts.phase23_qa.seed --scenario small   # 1 Admin + 1 Staff + 32 Leaders + 32x4   Members =   162

Temporary passwords go ONLY to the Git-ignored QA_CREDENTIALS_<scenario>.csv (mode 0600). They are never printed.
Records are written directly with the application's own ID allocators and password hasher; the public onboarding
flow is exercised separately by run_checks.py.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import os
import secrets
import sqlite3
import time
from datetime import datetime, timedelta, timezone

from backend.scripts.phase23_qa.common import MARKER, QA_EMAIL_DOMAIN, ROOT, bind_qa_db, scenario_paths

LEADERS = 32


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--scenario", required=True, choices=["full", "small"])
    args = ap.parse_args()
    per_leader = 128 if args.scenario == "full" else 4
    db_path, creds_path = scenario_paths(args.scenario)
    if creds_path.exists():
        raise SystemExit(f"REFUSED: {creds_path} already exists")
    bind_qa_db(db_path, must_exist=False)

    from backend.app.core.database import Base, SessionLocal, engine
    from backend.app.core.security import get_password_hash
    import importlib
    importlib.import_module("backend.app.models")  # registers every table on Base.metadata
    from backend.app.models.auth import Role, User, UserProfile
    from backend.app.models.leader_account import LeaderAccount
    from backend.app.models.member_onboarding import LeaderInvitation, MemberRegistration
    from backend.app.services.leader_id_service import allocate_leader_ids
    from backend.app.services.member_onboarding_service import _member_login_id
    from backend.scripts.seed_initial_roles import seed_roles_and_permissions

    t0 = time.time()
    Base.metadata.create_all(bind=engine)
    with engine.begin() as con:
        con.exec_driver_sql("CREATE TABLE qa_only_marker (marker TEXT NOT NULL CHECK (marker = 'QA_ONLY'), scenario TEXT NOT NULL)")
        con.exec_driver_sql("INSERT INTO qa_only_marker VALUES ('QA_ONLY', ?)", (args.scenario,))
        con.exec_driver_sql("CREATE TABLE qa_only_manifest (entity TEXT NOT NULL, entity_id TEXT NOT NULL, "
                            "marker TEXT NOT NULL CHECK (marker = 'QA_ONLY'), label TEXT)")

    db = SessionLocal()
    creds, manifest = [], []
    now = datetime.now(timezone.utc)

    def new_password() -> str:
        return "QA-" + secrets.token_urlsafe(18)

    def make_user(role_name, email, phone, name, login_id, roles):
        pw = new_password()
        u = User(email=email, phone=phone, full_name=name, hashed_password=get_password_hash(pw), is_active=True,
                 is_verified=True, login_id=login_id, roles=[roles[role_name]], password_changed_at=now)
        db.add(u)
        db.flush()
        db.add(UserProfile(user_id=u.id, city="QA City", state="QA State", country="India"))
        creds.append({"role": role_name, "login_id": login_id, "email": email, "mobile": phone, "password": pw,
                      "portal": role_name})
        manifest.append(("users", str(u.id), login_id))
        return u

    try:
        seed_roles_and_permissions(db)
        roles = {r.name: r for r in db.query(Role).all()}
        admin = make_user("ADMIN", f"qa_only.admin.001@{QA_EMAIL_DOMAIN}", "+919800000001", "QA_ONLY Admin 001", "QA-ADM-0001", roles)
        make_user("STAFF", f"qa_only.staff.001@{QA_EMAIL_DOMAIN}", "+919800000002", "QA_ONLY Staff 001", "QA-EMP-0001", roles)
        db.commit()

        member_no = 0
        for ln in range(1, LEADERS + 1):
            ids = allocate_leader_ids(db)
            lu = make_user("LEADER", f"qa_only.leader.{ln:03d}@{QA_EMAIL_DOMAIN}", f"+9199000{ln:05d}",
                           f"QA_ONLY Leader {ln:03d}", ids.login_id, roles)
            acct = LeaderAccount(user_id=lu.id, login_id=ids.login_id, reference_id=ids.reference_id, id_period=ids.period,
                                 id_seq=ids.seq, status="ACTIVE", status_changed_at=now, address_line1="QA_ONLY address",
                                 city="QA City", state="QA State", postal_code="000000", business_name=f"QA_ONLY Realty {ln:03d}",
                                 business_type="INDIVIDUAL", pan_number=f"QAONL{ln:04d}Q", kyc_status="VERIFIED",
                                 kyc_verified_by=admin.id, kyc_verified_at=now, email_verified_at=now, activated_at=now,
                                 is_synthetic=True, created_by=admin.id, version=1)
            db.add(acct)
            db.flush()
            manifest.append(("leader_accounts", str(acct.id), ids.login_id))
            inv = LeaderInvitation(leader_account_id=acct.id, token_hash=hashlib.sha256(secrets.token_bytes(32)).hexdigest(),
                                   expires_at=now + timedelta(days=30), created_by=admin.id)
            db.add(inv)
            db.flush()
            manifest.append(("leader_invitations", str(inv.id), ids.login_id))
            tree_regs, tree_levels = [], []
            for k in range(1, per_leader + 1):
                member_no += 1
                mid, period, seq = _member_login_id(db)
                email = f"qa_only.member.{member_no:05d}@{QA_EMAIL_DOMAIN}"
                mobile = f"+9197{member_no:08d}"
                mu = make_user("MEMBER", email, mobile, f"QA_ONLY Member L{ln:03d}-M{k:03d}", mid, roles)
                if k <= 2:
                    parent_reg_id, placement_side, tree_level = None, ("LEFT" if k == 1 else "RIGHT"), 1
                else:
                    parent_index = (k - 3) // 2
                    parent_reg_id = tree_regs[parent_index].id
                    placement_side = "LEFT" if k % 2 == 1 else "RIGHT"
                    tree_level = tree_levels[parent_index] + 1
                reg = MemberRegistration(
                    leader_account_id=acct.id, invitation_id=inv.id,
                    parent_registration_id=parent_reg_id, placement_side=placement_side, tree_level=tree_level,
                    access_token_hash=hashlib.sha256(secrets.token_bytes(32)).hexdigest(), status="APPROVED",
                    full_name=mu.full_name, dob="1990-01-01", gender="OTHER", mobile=mobile, email=email,
                    address_line1="QA_ONLY address", city="QA City", state="QA State", postal_code="000000",
                    mobile_verified_at=now, email_verified_at=now, password_set_at=now, privacy_notice_version="QA",
                    terms_version="QA", consent_accepted_at=now, consent_ip="127.0.0.1", submitted_at=now,
                    decided_by=admin.id, decided_at=now, user_id=mu.id, member_login_id=mid, id_period=period,
                    id_seq=seq, activated_at=now, version=1)
                db.add(reg)
                db.flush()
                tree_regs.append(reg)
                tree_levels.append(tree_level)
                manifest.append(("member_registrations", str(reg.id), mid))
            db.commit()
            print(f"leader {ln:02d}/{LEADERS} seeded ({member_no} members so far, {time.time() - t0:.0f}s)")
    finally:
        db.close()

    with engine.begin() as con:
        raw = con.connection
        raw.executemany("INSERT INTO qa_only_manifest (entity, entity_id, marker, label) VALUES (?, ?, 'QA_ONLY', ?)", manifest)

    creds_path.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(creds_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["role", "login_id", "email", "mobile", "password", "portal"])
        w.writeheader()
        w.writerows(creds)
    print(f"DONE scenario={args.scenario} accounts={len(creds)} seconds={time.time() - t0:.0f} "
          f"db={db_path.relative_to(ROOT)} credentials=<git-ignored {creds_path.relative_to(ROOT)}>")


if __name__ == "__main__":
    main()
