"""Central RBAC role definitions and permission matrix.

Role names match rows seeded in the `roles` table for the RERA-compliant
Real Estate & Managed Farmland Estate ERP.
"""
from typing import Dict, Iterable, List, Set

SUPER_ADMIN = "SUPER_ADMIN"
ADMIN = "ADMIN"
LEADER = "LEADER"
MEMBER = "MEMBER"
STAFF = "STAFF"
DIRECTOR = "DIRECTOR"
ACCOUNTS = "ACCOUNTS"
SALES_EXEC = "SALES_EXEC"
RERA_AGENT = "RERA_AGENT"
CUSTOMER = "CUSTOMER"

ALL_ROLES: List[str] = [
    SUPER_ADMIN,
    ADMIN,
    LEADER,
    MEMBER,
    STAFF,
    DIRECTOR,
    ACCOUNTS,
    SALES_EXEC,
    RERA_AGENT,
    CUSTOMER,
]

# Governance & system administration
ADMIN_ROLES: List[str] = [SUPER_ADMIN, ADMIN]

# Financial reconciliation, milestone verification & RERA brokerage payout
FINANCE_ROLES: List[str] = [SUPER_ADMIN, ADMIN, ACCOUNTS]

# Governance / finance roles with company-wide records access. SALES_EXEC remains a
# legacy role but is intentionally treated as assigned-work staff, never backoffice.
BACKOFFICE_ROLES: List[str] = [SUPER_ADMIN, ADMIN, ACCOUNTS]

# The STAFF portal also serves legacy SALES_EXEC accounts with the same assigned-work boundary.
STAFF_ROLES: List[str] = [STAFF, SALES_EXEC]

# CRM enquiries, site visits, soil testing & customer intake
ENQUIRY_ROLES: List[str] = [SUPER_ADMIN, ADMIN, SALES_EXEC, STAFF, ACCOUNTS]

# Regulatory audit trail inspection
AUDIT_ROLES: List[str] = [SUPER_ADMIN, ADMIN, ACCOUNTS]

# Portal mapping is compatibility-only. Database role names are preserved; no role is
# renamed or merged by this mapping. Explicit permissions and endpoint ownership checks
# remain authoritative.
LEGACY_PORTAL_MAPPING: Dict[str, str] = {
    DIRECTOR: ADMIN,
    ACCOUNTS: STAFF,
    RERA_AGENT: LEADER,
    CUSTOMER: MEMBER,
    SALES_EXEC: STAFF,
}

ROLE_COMPATIBILITY_GROUPS = (
    frozenset({LEADER, RERA_AGENT}),
    frozenset({MEMBER, CUSTOMER}),
    frozenset({STAFF, SALES_EXEC}),
)


ROLE_PERMISSIONS: Dict[str, Set[str]] = {
    SUPER_ADMIN: {"*"},
    ADMIN: {
        "users:read", "users:manage",
        "projects:read", "projects:manage",
        "plots:read", "plots:manage",
        "bookings:read", "bookings:manage",
        "milestones:read", "milestones:manage",
        "payments:read", "payments:submit", "payments:verify", "payments:refund",
        "partners:read", "partners:verify",
        "brokerage:read", "brokerage:manage",
        "buyers:read", "buyers:create", "buyers:verify",
        "documents:read", "documents:upload", "documents:verify",
        "soil:read", "soil:manage",
        "estate:read", "estate:manage",
        "enquiries:manage", "visits:manage", "employees:manage",
        "audit:read",
        "portfolio:read_all", "portfolio:reassign", "portfolio:export",
        "meetings:manage", "reports:export_collections", "reports:export_meetings",
    },
    # A Leader is a verified channel partner with direct bookings only.
    # No sponsor tree, joining fee, or downline compensation permission exists.
    LEADER: {
        "projects:read", "plots:read", "bookings:read_own",
        "partners:read_own", "brokerage:read_own", "documents:read_public",
        "portfolio:read_own", "portfolio:export_own",
        "meetings:read_own",
    },
    MEMBER: {
        "projects:read", "plots:read",
        "bookings:block_own", "bookings:book_own", "bookings:read_own",
        "milestones:read_own", "payments:submit_own", "payments:read_own",
        "buyers:manage_own", "documents:upload_own", "documents:read_own",
        "soil:request_own", "estate:manage_own",
        "portfolio:read_self",
        "reports:export_member_ledger",
    },
    STAFF: {
        "projects:read", "plots:read", "bookings:read", "bookings:create",
        "milestones:read", "payments:read", "payments:submit",
        "buyers:read", "buyers:create", "documents:read", "documents:upload",
        "soil:read", "soil:manage", "estate:read", "estate:manage",
        "enquiries:manage", "visits:manage",
    },
    # Backward-compatible Director access is read-only and operationally scoped.
    DIRECTOR: {
        "projects:read", "plots:read", "bookings:read", "milestones:read",
        "payments:read", "partners:read", "brokerage:read", "buyers:read",
        "documents:read", "soil:read", "estate:read", "enquiries:manage",
        "visits:manage", "audit:read",
    },
    ACCOUNTS: {
        "projects:read", "plots:read",
        "bookings:read",
        "milestones:read", "milestones:manage",
        "payments:read", "payments:verify", "payments:refund",
        "partners:read", "partners:verify",
        "brokerage:read", "brokerage:manage",
        "buyers:read",
        "documents:read",
        "audit:read",
        "reports:export_collections",
    },
    SALES_EXEC: {
        "projects:read", "plots:read",
        "bookings:read", "bookings:create",
        "milestones:read",
        "payments:read", "payments:submit",
        "buyers:read", "buyers:create",
        "documents:read", "documents:upload",
        "soil:read", "soil:manage",
        "estate:read", "estate:manage",
        "enquiries:manage", "visits:manage",
    },
    RERA_AGENT: {
        "projects:read", "plots:read",
        "bookings:read_own",
        "partners:read_own",
        "brokerage:read_own",
        "documents:read_public",
    },
    CUSTOMER: {
        "projects:read", "plots:read",
        "bookings:block_own", "bookings:book_own", "bookings:read_own",
        "milestones:read_own",
        "payments:submit_own", "payments:read_own",
        "buyers:manage_own",
        "documents:upload_own", "documents:read_own",
        "soil:request_own", "estate:manage_own",
    },
}


def normalize_roles(role_names: Iterable[str]) -> Set[str]:
    """Normalize stored names and expand compatibility groups for authorization only."""
    normalized = {r.strip().upper() for r in role_names if r}
    for group in ROLE_COMPATIBILITY_GROUPS:
        if normalized.intersection(group):
            normalized.update(group)
    return normalized


def has_permission(role_names: Iterable[str], permission_code: str) -> bool:
    """Return True if any role in `role_names` grants `permission_code`."""
    normalized = normalize_roles(role_names)
    for role in normalized:
        perms = ROLE_PERMISSIONS.get(role, set())
        if "*" in perms or permission_code in perms:
            return True
    return False
