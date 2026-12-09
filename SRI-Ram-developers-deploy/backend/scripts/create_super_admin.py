"""Create the first Super Admin account. Password is never stored in code or .env.

Usage (from repo root):
  Interactive: python -m backend.scripts.create_super_admin
  Automated:   $env:ADMIN_PASSWORD='...'; python -m backend.scripts.create_super_admin --email admin@sriramcity.com --full-name "Super Admin" --password-env ADMIN_PASSWORD
Run backend/scripts/seed_initial_roles.py first.
"""
import argparse
import getpass
import os
import sys

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from backend.app.core.database import SessionLocal
from backend.app.core.roles import SUPER_ADMIN
from backend.app.core.security import get_password_hash
from backend.app.models.auth import Role, User, UserProfile
from backend.app.services.audit_service import log_audit_event


def create_super_admin_user(email: str, full_name: str, password: str, phone: str | None = None) -> User:
    if len(password) < 12:
        raise ValueError("Password must be at least 12 characters long.")
    db = SessionLocal()
    try:
        role = db.query(Role).filter(Role.name == SUPER_ADMIN).first()
        if not role:
            raise RuntimeError("Roles not seeded. Run backend/scripts/seed_initial_roles.py first.")
        clean_email = email.strip().lower()
        if db.query(User).filter(User.email == clean_email).first():
            raise ValueError(f"A user with email '{clean_email}' already exists.")
        user = User(
            email=clean_email,
            phone=phone.strip() if phone else None,
            full_name=full_name.strip(),
            hashed_password=get_password_hash(password),
            is_active=True,
            is_verified=True,
            roles=[role],
        )
        db.add(user)
        db.flush()
        db.add(UserProfile(user_id=user.id))
        log_audit_event(
            db,
            user_id=user.id,
            action="CREATE_SUPER_ADMIN",
            entity_name="users",
            entity_id=user.id,
            new_values={"email": user.email, "roles": [SUPER_ADMIN]},
        )
        db.commit()
        db.refresh(user)
        return user
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Create Sri Ram City ERP Super Admin")
    parser.add_argument("--email", help="Super Admin email address")
    parser.add_argument("--full-name", help="Full name")
    parser.add_argument("--phone", default=None, help="Optional 10-digit phone number")
    parser.add_argument("--password-env", help="Environment variable holding password (>=12 chars)")
    args = parser.parse_args()

    email = (args.email or input("Super admin email: ")).strip().lower()
    full_name = (args.full_name or input("Full name: ")).strip()
    if args.password_env:
        password = os.environ.get(args.password_env, "")
        if not password:
            sys.exit(f"Environment variable '{args.password_env}' is empty or unset.")
    else:
        password = getpass.getpass("Password (min 12 chars): ")
        if password != getpass.getpass("Repeat password: "):
            sys.exit("Passwords do not match.")

    try:
        user = create_super_admin_user(email=email, full_name=full_name, password=password, phone=args.phone)
        print(f"Super admin created: {user.email} (role={SUPER_ADMIN})")
    except Exception as exc:
        sys.exit(str(exc))


if __name__ == "__main__":
    main()
