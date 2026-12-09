"""Canonical four-portal model (Phase 17).

Pure Python, no framework imports, so it can be unit-tested and reused by deps,
services and scripts. Database role rows are never renamed or merged; this module only
decides which *public portal* a set of role names may sign in to.

Rules
-----
* Exactly four public portals: ADMIN, LEADER, MEMBER, STAFF.
* SUPER_ADMIN and DIRECTOR belong to the ADMIN portal (SUPER_ADMIN has no tile of its
  own; DIRECTOR gets the read-only ``ADMIN_VIEWER`` profile, never full admin).
* A portal grants a UI shell, not privilege. Privileges still come from the role checks
  in ``deps.py`` / ``roles.py``.
* An account that resolves to the ADMIN portal may enter ONLY the ADMIN portal.
* Unknown / missing roles resolve to nothing (deny). There is no default-to-member.
"""
from dataclasses import dataclass, field
from typing import Dict, FrozenSet, Iterable, List, Optional, Tuple

PORTAL_ADMIN = "ADMIN"
PORTAL_LEADER = "LEADER"
PORTAL_MEMBER = "MEMBER"
PORTAL_STAFF = "STAFF"

PORTALS: Tuple[str, ...] = (PORTAL_ADMIN, PORTAL_LEADER, PORTAL_MEMBER, PORTAL_STAFF)

# Precedence only decides the *default* portal for a multi-role account.
PORTAL_PRECEDENCE: Tuple[str, ...] = (PORTAL_ADMIN, PORTAL_STAFF, PORTAL_LEADER, PORTAL_MEMBER)

PORTAL_ROLE_FAMILIES: Dict[str, FrozenSet[str]] = {
    PORTAL_ADMIN: frozenset({"ADMIN", "SUPER_ADMIN", "DIRECTOR"}),
    PORTAL_STAFF: frozenset({"STAFF", "SALES_EXEC", "ACCOUNTS"}),
    PORTAL_LEADER: frozenset({"LEADER", "RERA_AGENT"}),
    PORTAL_MEMBER: frozenset({"MEMBER", "CUSTOMER"}),
}

# Roles that carry admin-level authority. Stripped from sessions opened on another portal.
ADMIN_FAMILY_ROLES: FrozenSet[str] = PORTAL_ROLE_FAMILIES[PORTAL_ADMIN]

PORTAL_DASHBOARD_PATH: Dict[str, str] = {
    PORTAL_ADMIN: "/admin/dashboard",
    PORTAL_LEADER: "/leader/dashboard",
    PORTAL_MEMBER: "/member/dashboard",
    PORTAL_STAFF: "/staff/dashboard",
}

PORTAL_LABEL: Dict[str, str] = {
    PORTAL_ADMIN: "Admin",
    PORTAL_LEADER: "Leader",
    PORTAL_MEMBER: "Member",
    PORTAL_STAFF: "Staff",
}

# Capability profile inside a portal (informational; does not grant privilege by itself).
_PROFILE_BY_ROLE: Dict[str, str] = {
    "DIRECTOR": "ADMIN_VIEWER",
    "ACCOUNTS": "FINANCE",
    "SALES_EXEC": "SALES",
}


@dataclass(frozen=True)
class PortalResolution:
    portal: Optional[str]                    # default portal, None => deny
    eligible_portals: Tuple[str, ...]        # portals this account may sign in to
    profile: Optional[str] = None
    legacy_roles: Tuple[str, ...] = field(default_factory=tuple)
    is_governance: bool = False              # SUPER_ADMIN present
    unknown_roles: Tuple[str, ...] = field(default_factory=tuple)

    @property
    def dashboard_path(self) -> Optional[str]:
        return PORTAL_DASHBOARD_PATH.get(self.portal) if self.portal else None


_LEGACY = frozenset({"DIRECTOR", "ACCOUNTS", "SALES_EXEC", "RERA_AGENT", "CUSTOMER"})


def normalize_portal(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    v = str(value).strip().upper()
    return v if v in PORTALS else None


def resolve_portal(role_names: Iterable[str]) -> PortalResolution:
    """Resolve the portals a set of stored role names may use. Never raises."""
    names = {str(r).strip().upper() for r in role_names if r and str(r).strip()}
    matched: List[str] = []
    known: set = set()
    for portal in PORTAL_PRECEDENCE:
        family = PORTAL_ROLE_FAMILIES[portal]
        hit = names & family
        if hit:
            matched.append(portal)
            known |= hit
    unknown = tuple(sorted(names - known))

    # An admin-family account never enters another portal.
    eligible: Tuple[str, ...] = (PORTAL_ADMIN,) if PORTAL_ADMIN in matched else tuple(matched)
    default = eligible[0] if eligible else None

    profile = None
    if default == PORTAL_ADMIN:
        profile = "ADMIN_VIEWER" if names & {"DIRECTOR"} and not names & {"ADMIN", "SUPER_ADMIN"} else "ADMIN"
    elif default == PORTAL_STAFF:
        profile = "FINANCE" if "ACCOUNTS" in names else _PROFILE_BY_ROLE.get(
            next((r for r in sorted(names) if r in _PROFILE_BY_ROLE), ""), "STAFF")
    elif default:
        profile = default

    return PortalResolution(
        portal=default,
        eligible_portals=eligible,
        profile=profile,
        legacy_roles=tuple(sorted(names & _LEGACY)),
        is_governance="SUPER_ADMIN" in names,
        unknown_roles=unknown,
    )


def check_portal_entry(role_names: Iterable[str], requested_portal: Optional[str]) -> Tuple[bool, str]:
    """Return (allowed, reason_code). reason_code is machine-readable."""
    requested = normalize_portal(requested_portal)
    if requested is None:
        return False, "PORTAL_INVALID"
    res = resolve_portal(role_names)
    if not res.eligible_portals:
        return False, "NO_PORTAL_ROLE"
    if requested not in res.eligible_portals:
        return False, "PORTAL_MISMATCH"
    return True, "OK"


def strip_admin_authority(role_names: Iterable[str], session_portal: Optional[str]) -> set:
    """Roles effective for a session opened on ``session_portal``.

    A session opened on a non-admin portal never carries admin-family authority, even if
    the underlying user also holds an admin role (defence in depth for dual-role rows).
    Sessions with no portal claim (legacy tokens) are left unchanged.
    """
    roles = {str(r).strip().upper() for r in role_names if r}
    if session_portal and normalize_portal(session_portal) not in (None, PORTAL_ADMIN):
        roles -= ADMIN_FAMILY_ROLES
    return roles
