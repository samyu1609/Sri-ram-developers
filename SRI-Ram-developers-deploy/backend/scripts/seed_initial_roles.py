"""Initial setup script to seed RERA Real Estate & Managed Estate ERP roles and permissions."""
import os
import sys

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from sqlalchemy.orm import Session
from backend.app.core.database import SessionLocal
from backend.app.core.roles import ROLE_PERMISSIONS
from backend.app.models.auth import Permission, Role

DEFAULT_ROLES = [
    {"name": "SUPER_ADMIN", "display_name": "Super Administrator", "description": "Unrestricted platform governance, role assignment and compliance audit", "is_system_role": True},
    {"name": "ADMIN", "display_name": "Administrator", "description": "Layout project governance, inventory CRUD, KYC & deed verification", "is_system_role": True},
    {"name": "LEADER", "display_name": "Verified Property Leader", "description": "Verified channel partner with access only to own direct bookings and brokerage", "is_system_role": True},
    {"name": "MEMBER", "display_name": "Property Buyer Member", "description": "Registered plot buyer with access to own profile, bookings, payments and documents", "is_system_role": True},
    {"name": "STAFF", "display_name": "Operations Staff", "description": "Operational CRM, buyer intake and assigned back-office work", "is_system_role": True},
    {"name": "DIRECTOR", "display_name": "Director", "description": "Read-only executive oversight of property operations", "is_system_role": True},
    {"name": "ACCOUNTS", "display_name": "Accounts & RERA Compliance", "description": "Payment verification, escrow reconciliation, milestone updates & brokerage payout", "is_system_role": True},
    {"name": "SALES_EXEC", "display_name": "Sales Executive", "description": "Enquiry CRM, site visits, buyer intake & managed farmland add-on coordination", "is_system_role": True},
    {"name": "RERA_AGENT", "display_name": "RERA Channel Partner", "description": "Licensed TNRERA channel partner scoped to own attributed bookings & brokerage", "is_system_role": True},
    {"name": "CUSTOMER", "display_name": "Customer / Plot Buyer", "description": "Default role for registered property buyers and prospects", "is_system_role": True},
]

PERMISSION_CATALOG = [
    ("users:read", "View Users", "users"),
    ("users:manage", "Manage Users & Roles", "users"),
    ("projects:read", "View Layout Projects", "land"),
    ("projects:manage", "Create & Update DTCP/TNRERA Projects", "land"),
    ("plots:read", "View Individual Plots", "land"),
    ("plots:manage", "Manage Plot Inventory & Overrides", "land"),
    ("bookings:read", "View All Plot Bookings", "bookings"),
    ("bookings:read_own", "View Own Plot Bookings", "bookings"),
    ("bookings:create", "Assist Buyer Plot Booking", "bookings"),
    ("bookings:manage", "Manage Plot Booking Conveyance", "bookings"),
    ("bookings:block_own", "Place Plot Block Hold", "bookings"),
    ("bookings:book_own", "Confirm Own Plot Booking", "bookings"),
    ("milestones:read", "View Stage-Wise Payment Milestones", "stages"),
    ("milestones:read_own", "View Own Plot Milestones", "stages"),
    ("milestones:manage", "Update Payment Milestones", "stages"),
    ("payments:read", "View All Payment Receipts", "financial"),
    ("payments:read_own", "View Own Payment Receipts", "financial"),
    ("payments:submit", "Submit Buyer Payment Receipts", "financial"),
    ("payments:submit_own", "Submit Own Payment Receipt", "financial"),
    ("payments:verify", "Verify & Reconcile Milestone Payments", "financial"),
    ("payments:refund", "Process Booking Payment Refunds", "financial"),
    ("partners:read", "View RERA Channel Partners", "partners"),
    ("partners:read_own", "View Own RERA Partner Profile", "partners"),
    ("partners:verify", "Verify TNRERA Agent Licenses", "partners"),
    ("brokerage:read", "View RERA Brokerage Ledger", "partners"),
    ("brokerage:read_own", "View Own RERA Brokerage Ledger", "partners"),
    ("brokerage:manage", "Calculate & Pay Single-Level Brokerage", "partners"),
    ("buyers:read", "View Buyer KYC Profiles", "buyers"),
    ("buyers:create", "Create Buyer Profiles", "buyers"),
    ("buyers:verify", "Verify Buyer KYC Records", "buyers"),
    ("buyers:manage_own", "Manage Own Buyer KYC Profile", "buyers"),
    ("documents:read", "View Vault Documents", "documents"),
    ("documents:read_public", "View Public Statutory Approvals", "documents"),
    ("documents:read_own", "View Own Conveyance & KYC Vault", "documents"),
    ("documents:upload", "Upload Sale Agreement / Patta / EC / Sale Deed", "documents"),
    ("documents:upload_own", "Upload Own KYC Documents", "documents"),
    ("documents:verify", "Verify Vault Documents", "documents"),
    ("soil:read", "View Soil Test Reports", "soil"),
    ("soil:manage", "Manage Soil Health Testing", "soil"),
    ("soil:request_own", "Submit Soil Health Test Request", "soil"),
    ("estate:read", "View Managed Farmland Add-ons", "estate"),
    ("estate:manage", "Manage Estate Add-on Milestones", "estate"),
    ("estate:manage_own", "Manage Own Post-Sale Estate Add-ons", "estate"),
    ("enquiries:manage", "Manage Customer Enquiries", "enquiries"),
    ("visits:manage", "Manage Property Site Visits", "visits"),
    ("enquiries:read", "View Customer Enquiries", "enquiries"),
    ("visits:read", "View Property Site Visits", "visits"),
    ("employees:manage", "Manage Staff Directory", "employees"),
    ("audit:read", "Inspect Regulatory Audit Trail", "audit"),
    ("meetings:manage", "Create Leader Meetings, Mark Attendance & Follow Up", "meetings"),
    ("meetings:read_own", "View Own Meeting Invitations & Attendance", "meetings"),
    ("reports:export_collections", "Export Collections / Refunds Report", "reports"),
    ("reports:export_member_ledger", "Export Own Payment Ledger", "reports"),
    ("reports:export_meetings", "Export Meeting Attendance Report", "reports"),
]


def seed_roles_and_permissions(db: Session) -> dict:
    created_roles = 0
    created_perms = 0
    perm_by_code = {}

    for code, name, module in PERMISSION_CATALOG:
        existing = db.query(Permission).filter(Permission.code == code).first()
        if not existing:
            existing = Permission(code=code, name=name, module=module)
            db.add(existing)
            created_perms += 1
        perm_by_code[code] = existing

    db.flush()

    for r_data in DEFAULT_ROLES:
        role = db.query(Role).filter(Role.name == r_data["name"]).first()
        if not role:
            role = Role(**r_data)
            db.add(role)
            created_roles += 1
        else:
            role.display_name = r_data["display_name"]
            role.description = r_data["description"]
            role.is_system_role = True

        allowed_codes = ROLE_PERMISSIONS.get(r_data["name"], set())
        if "*" in allowed_codes:
            role.permissions = list(perm_by_code.values())
        else:
            role.permissions = [perm_by_code[c] for c in sorted(allowed_codes) if c in perm_by_code]

    db.commit()
    return {"created_roles": created_roles, "created_permissions": created_perms}


def seed():
    db = SessionLocal()
    try:
        res = seed_roles_and_permissions(db)
        print(
            f"Seeding completed: {res['created_roles']} roles created, "
            f"{res['created_permissions']} permissions created."
        )
    except Exception as e:
        db.rollback()
        print(f"Seeding failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
