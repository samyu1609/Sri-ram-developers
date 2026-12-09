"""Create (or reset) three DEV login accounts so you can click through all three portals.

    Admin   ID: admin           password: admin123
    Leader  ID: SL-YYYYMM-NNN   password: leader123     (the exact ID is printed)
    Member  ID: MB-YYYYMM-NNNN  password: member123     (the exact ID is printed; belongs to the Leader above)

Run from the repository root (the database must already be migrated: `alembic upgrade head`):

    python -m backend.scripts.seed_dev_login_accounts

SAFETY: these passwords are public. The script refuses to run unless ENVIRONMENT is development / dev / local / test,
and it only touches the three accounts below. Safe to run again: it finds the same accounts and resets their passwords.
Never run it against a live database and delete these accounts before going live.
"""
from __future__ import annotations

import secrets
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from backend.app.core.config import settings  # noqa: E402

if settings.ENVIRONMENT.lower() not in ("development", "dev", "local", "test"):
    raise SystemExit(f"Refusing to run: ENVIRONMENT is '{settings.ENVIRONMENT}'. Dev logins with public passwords are for development only.")

from backend.app.core.database import SessionLocal  # noqa: E402
from backend.app.core.security import get_password_hash  # noqa: E402
from backend.app.models import *  # noqa: F401,F403,E402
from backend.app.models.auth import Role, User, UserProfile  # noqa: E402
from backend.app.models.leader_account import LeaderAccount  # noqa: E402
from backend.app.models.member_onboarding import LeaderInvitation, MemberRegistration  # noqa: E402
from backend.app.services.leader_id_service import allocate_leader_ids  # noqa: E402
from backend.app.services.member_onboarding_service import _member_login_id  # noqa: E402
from backend.scripts.seed_initial_roles import seed_roles_and_permissions  # noqa: E402

ADMIN_EMAIL, ADMIN_PW = "admin@dev.sriramcity.com", "admin123"
LEADER_EMAIL, LEADER_PW = "leader.dev@dev.sriramcity.com", "leader123"
MEMBER_EMAIL, MEMBER_PW = "member.dev@dev.sriramcity.com", "member123"


def _role(db, name: str) -> Role:
    r = db.query(Role).filter(Role.name == name).first()
    if r is None:
        raise SystemExit(f"Role {name} missing. Run the role seed / migrations first.")
    return r


def _user(db, *, email, phone, name, password, role, login_id) -> User:
    now = datetime.now(timezone.utc)
    u = db.query(User).filter(User.email == email).first()
    if u is None:
        u = User(email=email, phone=phone, full_name=name, hashed_password=get_password_hash(password),
                 is_active=True, is_verified=True, login_id=login_id, roles=[_role(db, role)])
        db.add(u)
        db.flush()
        db.add(UserProfile(user_id=u.id))
    else:
        u.hashed_password, u.is_active, u.is_verified = get_password_hash(password), True, True
    if hasattr(u, "password_changed_at"):
        u.password_changed_at = now
    return u


def main() -> None:
    db = SessionLocal()
    try:
        seed_roles_and_permissions(db)
        now = datetime.now(timezone.utc)

        # ---- Admin: login ID "admin" is stored upper-case because the login lookup upper-cases what you type.
        _user(db, email=ADMIN_EMAIL, phone="9000000001", name="Dev Admin", password=ADMIN_PW, role="ADMIN", login_id="ADMIN")

        # ---- Leader
        acct = db.query(LeaderAccount).join(User, LeaderAccount.user_id == User.id).filter(User.email == LEADER_EMAIL).first()
        if acct is None:
            ids = allocate_leader_ids(db)
            lu = _user(db, email=LEADER_EMAIL, phone="9000000002", name="Dev Leader", password=LEADER_PW, role="LEADER", login_id=ids.login_id)
            acct = LeaderAccount(user_id=lu.id, login_id=ids.login_id, reference_id=ids.reference_id, id_period=ids.period, id_seq=ids.seq,
                                 status="ACTIVE", status_changed_at=now, address_line1="1 Dev Street", city="Perundurai", state="Tamil Nadu",
                                 postal_code="638052", business_name="Dev Leader Co", business_type="INDIVIDUAL", kyc_status="VERIFIED",
                                 kyc_verified_at=now, email_verified_at=now, mobile_verified_at=now, activated_at=now,
                                 is_synthetic=True, version=1)
            db.add(acct)
            db.flush()
        else:
            _user(db, email=LEADER_EMAIL, phone="9000000002", name="Dev Leader", password=LEADER_PW, role="LEADER", login_id=acct.login_id)
            acct.status = "ACTIVE"

        # ---- Member (approved, first-level LEFT slot under that Leader)
        reg = db.query(MemberRegistration).filter(MemberRegistration.email == MEMBER_EMAIL).first()
        if reg is None:
            inv = db.query(LeaderInvitation).filter_by(leader_account_id=acct.id, revoked_at=None).first()
            if inv is None:
                inv = LeaderInvitation(leader_account_id=acct.id, token_hash=uuid.uuid4().hex + uuid.uuid4().hex, expires_at=now + timedelta(days=365))
                db.add(inv)
                db.flush()
            login_id, period, seq = _member_login_id(db)
            mu = _user(db, email=MEMBER_EMAIL, phone="9000000003", name="Dev Member", password=MEMBER_PW, role="MEMBER", login_id=login_id)
            reg = MemberRegistration(
                leader_account_id=acct.id, invitation_id=inv.id, access_token_hash=secrets.token_hex(32), status="APPROVED",
                full_name="Dev Member", mobile="+919000000003", email=MEMBER_EMAIL, city="Perundurai", state="Tamil Nadu",
                mobile_verified_at=now, email_verified_at=now, consent_accepted_at=now, password_set_at=now,
                tree_level=1, placement_side="LEFT", root_slot_no=1, user_id=mu.id, member_login_id=login_id,
                id_period=period, id_seq=seq, activated_at=now, version=1)
            db.add(reg)
        else:
            _user(db, email=MEMBER_EMAIL, phone="9000000003", name="Dev Member", password=MEMBER_PW, role="MEMBER", login_id=reg.member_login_id)
        db.commit()

        print("\nDEV LOGINS (public passwords, development only)")
        print(f"  Admin   portal  ID: admin            password: {ADMIN_PW}")
        print(f"  Leader  portal  ID: {acct.login_id:<16} password: {LEADER_PW}     (reference ID {acct.reference_id})")
        print(f"  Member  portal  ID: {reg.member_login_id:<16} password: {MEMBER_PW}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
