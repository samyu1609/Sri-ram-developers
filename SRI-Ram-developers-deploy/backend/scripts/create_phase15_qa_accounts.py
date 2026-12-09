"""Create isolated Phase 15 login accounts in a brand-new local SQLite database.

Run from repository root with PHASE15_QA_DB set to a path under backend/qa.
The script refuses any existing file and never reads a configured live database.
"""
from __future__ import annotations

import csv
import os
import secrets
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

db_path = Path(os.environ.get("PHASE15_QA_DB", ""))
if not db_path.is_absolute() or db_path.suffix != ".sqlite3" or "backend/qa" not in db_path.as_posix():
    raise SystemExit("Set PHASE15_QA_DB to an absolute .sqlite3 path under backend/qa.")
if db_path.exists():
    raise SystemExit(f"Refusing to use an existing database file: {db_path}")
db_path.parent.mkdir(parents=True, exist_ok=True)

# Override any .env configuration before importing application/database modules.
os.environ["DATABASE_URL"] = f"sqlite:///{db_path.as_posix()}"
os.environ["ENVIRONMENT"] = "test"

from backend.app.core.database import Base, SessionLocal, engine  # noqa: E402
from backend.app.core.security import get_password_hash  # noqa: E402
from backend.app.models import *  # noqa: F403,E402
from backend.app.models.auth import Role, User, UserProfile  # noqa: E402
from backend.app.models.channel_partner import ChannelPartner  # noqa: E402
from backend.app.models.employee import Employee  # noqa: E402
from backend.app.models.membership import BuyerProfile  # noqa: E402
from backend.app.services.id_sequence_service import next_leader_id, next_member_id  # noqa: E402
from backend.app.services.reference_id_service import new_referral_reference_id  # noqa: E402
from backend.scripts.seed_initial_roles import seed_roles_and_permissions  # noqa: E402

Base.metadata.create_all(bind=engine)
db = SessionLocal()
accounts: list[dict[str, str]] = []


def unique_password() -> str:
    return "QA!" + secrets.token_urlsafe(24)


def create_user(role_name: str, index: int, display_name: str) -> tuple[User, str]:
    role = db.query(Role).filter(Role.name == role_name).one()
    email = f"phase15.{role_name.lower()}.{index:03d}@qa-sriramcity.com"
    password = unique_password()
    user = User(
        email=email,
        phone=f"90000{len(accounts) + 1:05d}",
        full_name=display_name,
        hashed_password=get_password_hash(password),
        is_active=True,
        is_verified=True,
        roles=[role],
    )
    db.add(user)
    db.flush()
    db.add(UserProfile(user_id=user.id, city="Perundurai", state="Tamil Nadu", country="India"))
    return user, password


try:
    seeded = seed_roles_and_permissions(db)
    # Explicit safety check: this is a newly created database, with only seeded RBAC rows.
    if db.query(User).count() != 0 or db.query(BuyerProfile).count() != 0 or db.query(ChannelPartner).count() != 0:
        raise RuntimeError("Safety check failed: target database contains user or business records.")

    admin, password = create_user("ADMIN", 1, "QA Admin 001")
    accounts.append({"role": "ADMIN", "login": admin.email, "person_id": "", "reference_id": "", "password": password,
                     "status": "ACTIVE • QA ONLY", "dashboard_url": "/admin/dashboard"})
    staff, password = create_user("STAFF", 1, "QA Staff 001")
    db.add(Employee(user_id=staff.id, employee_id_code="QA-STAFF-001", department="Operations", designation="QA Staff",
                    joining_date=date.today(), assigned_territory="QA Only", is_active=True, notes="Synthetic Phase 15 account"))
    accounts.append({"role": "STAFF", "login": staff.email, "person_id": "QA-STAFF-001", "reference_id": "", "password": password,
                     "status": "ACTIVE • QA ONLY", "dashboard_url": "/staff/dashboard"})

    leaders: list[tuple[User, ChannelPartner, str]] = []
    for i in range(1, 33):
        user, password = create_user("LEADER", i, f"QA Leader {i:03d}")
        partner = ChannelPartner(
            user_id=user.id,
            partner_code=next_leader_id(db),
            referral_reference_id=new_referral_reference_id("leader"),
            rera_registration_number=f"QA-ONLY-NOT-REAL-{i:03d}",
            pan_number=f"QA{i:07d}X",
            verification_status="VERIFIED",
            verified_by=admin.id,
            is_active=True,
        )
        db.add(partner)
        db.flush()
        leaders.append((user, partner, password))
        accounts.append({"role": "LEADER", "login": user.email, "person_id": partner.partner_code,
                         "reference_id": partner.referral_reference_id, "password": password,
                         "status": "ACTIVE • VERIFIED • QA ONLY", "dashboard_url": "/leader/dashboard"})

    # Exactly 128 members total, four sponsored by each synthetic verified Leader.
    for i in range(1, 129):
        leader_user, partner, _ = leaders[(i - 1) // 4]
        user, password = create_user("MEMBER", i, f"QA Member {i:03d}")
        buyer = BuyerProfile(
            user_id=user.id,
            buyer_code=next_member_id(db),
            referral_reference_id=new_referral_reference_id("member"),
            full_name=user.full_name,
            father_or_spouse_name=f"QA Guardian {i:03d}",
            mobile_number=user.phone,
            email=user.email,
            address="Synthetic QA address; not a real customer",
            city="Perundurai",
            taluk="Perundurai",
            district="Erode",
            state="Tamil Nadu",
            pincode="638052",
            aadhaar_number=f"99999999{i:04d}",
            assigned_agent_id=partner.id,
            sponsor_user_id=leader_user.id,
            sponsor_code=partner.referral_reference_id,
            placement_side=None,
            tree_stage=1,
            kyc_status="PENDING",
            profile_status="PENDING",
            leader_review_status="PENDING",
            activation_required=False,
        )
        db.add(buyer)
        db.flush()
        accounts.append({"role": "MEMBER", "login": user.email, "person_id": buyer.buyer_code,
                         "reference_id": buyer.referral_reference_id, "password": password,
                         "status": "ACTIVE LOGIN • KYC PENDING • QA ONLY", "dashboard_url": "/member/dashboard"})

    db.commit()
    if len(accounts) != 162:
        raise RuntimeError(f"Expected 162 accounts, created {len(accounts)}.")
    unique_values = {
        "emails": len({x["login"] for x in accounts}),
        "passwords": len({x["password"] for x in accounts}),
        "leader_ids": db.query(ChannelPartner.partner_code).count(),
        "leader_refs": db.query(ChannelPartner.referral_reference_id).count(),
        "member_ids": db.query(BuyerProfile.buyer_code).count(),
        "member_refs": db.query(BuyerProfile.referral_reference_id).count(),
        "members_with_verified_sponsor": db.query(BuyerProfile).filter(
            BuyerProfile.assigned_agent_id.is_not(None), BuyerProfile.sponsor_user_id.is_not(None),
            BuyerProfile.sponsor_code.is_not(None)
        ).count(),
    }
    if any(unique_values[k] != expected for k, expected in {
        "emails": 162, "passwords": 162, "leader_ids": 32, "leader_refs": 32,
        "member_ids": 128, "member_refs": 128, "members_with_verified_sponsor": 128,
    }.items()):
        raise RuntimeError(f"QA dataset integrity check failed: {unique_values}")

    output_dir = ROOT / "docs" / "rework" / "phase15"
    output_dir.mkdir(parents=True, exist_ok=True)
    csv_path = output_dir / "QA_LOGIN_CREDENTIALS.csv"
    with csv_path.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=["role", "login", "person_id", "reference_id", "password", "status", "dashboard_url"])
        writer.writeheader()
        writer.writerows(accounts)
    md_path = ROOT / "docs" / "rework" / "QA_LOGIN_CREDENTIALS.md"
    role_order = {"ADMIN": 0, "STAFF": 1, "LEADER": 2, "MEMBER": 3}
    ordered = sorted(accounts, key=lambda a: (role_order[a["role"]], a["login"]))
    with md_path.open("w", encoding="utf-8") as handle:
        handle.write("# Isolated Phase 15 QA login credentials\n\n")
        handle.write("**Local QA only.** These synthetic credentials work only with the isolated SQLite QA database. Never publish or commit this file. No first-login password-change feature exists in the current application.\n\n")
        handle.write("## Admin and Staff\n\n| Role | Login | Password | Status | Dashboard |\n|---|---|---|---|---|\n")
        for item in ordered[:2]:
            handle.write(f"| {item['role']} | `{item['login']}` | `{item['password']}` | {item['status']} | `{item['dashboard_url']}` |\n")
        for role in ("LEADER", "MEMBER"):
            handle.write(f"\n## {role.title()} accounts\n\n| Login | ID | Reference ID | Password | Status | Dashboard |\n|---|---|---|---|---|---|\n")
            for item in ordered:
                if item["role"] == role:
                    handle.write(f"| `{item['login']}` | `{item['person_id']}` | `{item['reference_id']}` | `{item['password']}` | {item['status']} | `{item['dashboard_url']}` |\n")
    print(f"QA_DB={db_path}")
    print(f"QA_ACCOUNTS={len(accounts)}")
    print(f"INTEGRITY={unique_values}")
    print(f"CREDENTIALS={md_path}")
    print(f"CSV={csv_path}")
finally:
    db.close()
