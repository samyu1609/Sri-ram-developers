"""Seed demo login accounts: 1 Admin, 1 Staff, 32 Leaders, 128 Members.

Tree per Leader (4 members):
    Leader ─┬─ Member A ── Member C
            └─ Member B ── Member D

Run from the repository root, after `alembic upgrade head`:
    python backend/scripts/seed_demo_accounts.py --csv /secure/path/DEMO_LOGINS.csv

* If the CSV exists, its passwords are reused; otherwise random ones are generated
  and written there. Keep that file private and never commit it.
* Existing accounts (same email) are left untouched, so re-running is safe.
* DEMO DATA ONLY (RERA / PAN / Aadhaar values are fake). The script refuses to run
  when ENVIRONMENT=production.
"""
from __future__ import annotations

import argparse
import csv
import secrets
import sys
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from backend.app.core.config import settings  # noqa: E402
from backend.app.core.database import SessionLocal  # noqa: E402
from backend.app.core.security import get_password_hash  # noqa: E402
from backend.app.models import *  # noqa: F403,E402
from backend.app.models.auth import Role, User, UserProfile  # noqa: E402
from backend.app.models.channel_partner import ChannelPartner  # noqa: E402
from backend.app.models.employee import Employee  # noqa: E402
from backend.app.models.membership import BuyerProfile  # noqa: E402
from backend.app.services.id_sequence_service import next_leader_id, next_member_id  # noqa: E402
from backend.app.services.reference_id_service import new_referral_reference_id  # noqa: E402
from backend.scripts.seed_initial_roles import seed_roles_and_permissions  # noqa: E402

DOMAIN = "sriramcity-demo.com"
FIELDS = ["role", "email", "password", "name", "person_id", "under_leader", "tree_parent", "side"]
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"


def password(prefix: str) -> str:
    return f"{prefix}@" + "".join(secrets.choice(ALPHABET) for _ in range(8))


def plan() -> list[dict]:
    """Deterministic account list (without passwords)."""
    rows = [
        dict(role="ADMIN", email=f"admin@{DOMAIN}", name="Demo Admin", prefix="Adm"),
        dict(role="STAFF", email=f"staff@{DOMAIN}", name="Demo Staff", prefix="Stf"),
    ]
    for n in range(1, 33):
        rows.append(dict(role="LEADER", email=f"leader{n:02d}@{DOMAIN}", name=f"Demo Leader {n:02d}", prefix="Ldr"))
    for i in range(1, 129):
        leader = (i - 1) // 4 + 1
        pos = (i - 1) % 4  # 0=A, 1=B, 2=C (under A), 3=D (under B)
        parent = "" if pos < 2 else f"member{i - 2:03d}@{DOMAIN}"
        rows.append(dict(role="MEMBER", email=f"member{i:03d}@{DOMAIN}", name=f"Demo Member {i:03d}", prefix="Mem",
                         under_leader=f"leader{leader:02d}@{DOMAIN}", tree_parent=parent,
                         side=["LEFT", "RIGHT", "LEFT", "LEFT"][pos]))
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", required=True, type=Path, help="Credentials file (private)")
    args = parser.parse_args()
    if settings.ENVIRONMENT.lower() in {"production", "prod"}:
        raise SystemExit("Refusing to seed demo accounts into a production environment.")

    saved: dict[str, str] = {}
    if args.csv.exists():
        with args.csv.open(encoding="utf-8-sig", newline="") as handle:
            saved = {r["email"]: r["password"] for r in csv.DictReader(handle)}

    db = SessionLocal()
    out, created = [], 0
    users: dict[str, User] = {}
    now = datetime.now(timezone.utc)
    try:
        seed_roles_and_permissions(db)
        for number, row in enumerate(plan(), start=1):
            existing = db.query(User).filter(User.email == row["email"]).first()
            pwd = saved.get(row["email"]) or ("(unchanged - account already existed)" if existing else password(row["prefix"]))
            record = {k: row.get(k, "") for k in FIELDS}
            record["password"] = pwd
            user = existing
            if not user:
                created += 1
                roles = [db.query(Role).filter(Role.name == row["role"]).one()]
                user = User(email=row["email"], phone=f"900010{number:04d}", full_name=row["name"],
                            hashed_password=get_password_hash(pwd), is_active=True, is_verified=True, roles=roles)
                db.add(user)
                db.flush()
                db.add(UserProfile(user_id=user.id, city="Perundurai", state="Tamil Nadu", country="India"))
            users[row["email"]] = user

            if row["role"] == "STAFF":
                if not db.query(Employee).filter(Employee.user_id == user.id).first():
                    db.add(Employee(user_id=user.id, employee_id_code="DEMO-STAFF-001", department="Operations",
                                    designation="Demo Staff", joining_date=date.today(), is_active=True))
                record["person_id"] = "DEMO-STAFF-001"
            elif row["role"] == "LEADER":
                partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == user.id).first()
                if not partner:
                    n = row["email"][6:8]
                    partner = ChannelPartner(
                        user_id=user.id, partner_code=next_leader_id(db),
                        referral_reference_id=new_referral_reference_id("leader"),
                        rera_registration_number=f"DEMO-NOT-REAL-{n}", pan_number=f"DEMO0000{n}",
                        verification_status="VERIFIED", verified_at=now, is_active=True)
                    db.add(partner)
                    db.flush()
                record["person_id"] = partner.partner_code
            elif row["role"] == "MEMBER":
                buyer = db.query(BuyerProfile).filter(BuyerProfile.user_id == user.id).first()
                if not buyer:
                    leader = users[row["under_leader"]]
                    partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == leader.id).one()
                    parent = None
                    if row["tree_parent"]:
                        parent = db.query(BuyerProfile).filter(BuyerProfile.user_id == users[row["tree_parent"]].id).one()
                    buyer = BuyerProfile(
                        user_id=user.id, buyer_code=next_member_id(db),
                        referral_reference_id=new_referral_reference_id("member"),
                        full_name=user.full_name, father_or_spouse_name="Demo Guardian",
                        mobile_number=user.phone, email=user.email, address="Demo address (not a real customer)",
                        pincode="638052", aadhaar_number=f"99999999{number:04d}",
                        assigned_agent_id=partner.id,
                        sponsor_buyer_id=parent.id if parent else None,
                        sponsor_user_id=parent.user_id if parent else leader.id,
                        sponsor_code=parent.referral_reference_id if parent else partner.referral_reference_id,
                        placement_side=row["side"], tree_stage=2 if parent else 1,
                        kyc_status="VERIFIED", profile_status="ACTIVE", leader_review_status="APPROVED",
                        leader_reviewed_by=leader.id, leader_reviewed_at=now, verified_at=now,
                        activation_required=False)
                    db.add(buyer)
                    db.flush()
                record["person_id"] = buyer.buyer_code
            out.append(record)

        args.csv.parent.mkdir(parents=True, exist_ok=True)
        with args.csv.open("w", encoding="utf-8-sig", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=FIELDS)
            writer.writeheader()
            writer.writerows(out)
        db.commit()
    finally:
        db.close()
    print(f"Accounts in plan: {len(out)}, newly created: {created}. Credentials: {args.csv}")


if __name__ == "__main__":
    main()
