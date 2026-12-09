"""Phase 17 — canonical portal resolver. Pure logic: no database, no HTTP."""
import pytest

from backend.app.core.portals import (
    PORTALS, check_portal_entry, normalize_portal, resolve_portal, strip_admin_authority,
)


@pytest.mark.parametrize("roles,portal,profile", [
    (["ADMIN"], "ADMIN", "ADMIN"),
    (["SUPER_ADMIN"], "ADMIN", "ADMIN"),
    (["DIRECTOR"], "ADMIN", "ADMIN_VIEWER"),
    (["STAFF"], "STAFF", "STAFF"),
    (["SALES_EXEC"], "STAFF", "SALES"),
    (["ACCOUNTS"], "STAFF", "FINANCE"),
    (["LEADER"], "LEADER", "LEADER"),
    (["LEADER", "RERA_AGENT"], "LEADER", "LEADER"),
    (["RERA_AGENT"], "LEADER", "LEADER"),
    (["MEMBER"], "MEMBER", "MEMBER"),
    (["CUSTOMER", "MEMBER"], "MEMBER", "MEMBER"),
    (["customer"], "MEMBER", "MEMBER"),          # stored names are case-normalised
])
def test_every_known_role_resolves_to_one_of_four_portals(roles, portal, profile):
    res = resolve_portal(roles)
    assert res.portal == portal and res.portal in PORTALS
    assert res.profile == profile


@pytest.mark.parametrize("roles", [[], ["MANAGER"], ["EMPLOYEE"], ["", None], ["nonsense"]])
def test_unknown_or_missing_roles_are_denied_not_defaulted_to_member(roles):
    res = resolve_portal(roles)
    assert res.portal is None and res.eligible_portals == ()
    assert check_portal_entry(roles, "MEMBER") == (False, "NO_PORTAL_ROLE")


def test_admin_family_can_only_enter_admin_portal():
    for roles in (["ADMIN"], ["SUPER_ADMIN"], ["DIRECTOR"], ["ADMIN", "LEADER"], ["ADMIN", "MEMBER", "STAFF"]):
        assert check_portal_entry(roles, "ADMIN") == (True, "OK")
        for other in ("LEADER", "MEMBER", "STAFF"):
            assert check_portal_entry(roles, other) == (False, "PORTAL_MISMATCH"), (roles, other)


def test_non_admin_roles_cannot_enter_admin_portal():
    for roles in (["LEADER"], ["MEMBER"], ["STAFF"], ["ACCOUNTS"], ["SALES_EXEC"], ["RERA_AGENT"], ["CUSTOMER"]):
        assert check_portal_entry(roles, "ADMIN") == (False, "PORTAL_MISMATCH"), roles


def test_each_portal_rejects_the_other_two_non_admin_portals():
    pairs = {"LEADER": ["LEADER"], "MEMBER": ["MEMBER"], "STAFF": ["STAFF"]}
    for own, roles in pairs.items():
        for other in pairs:
            ok, reason = check_portal_entry(roles, other)
            assert ok == (own == other)
            if not ok:
                assert reason == "PORTAL_MISMATCH"


def test_multi_role_non_admin_account_may_choose_either_of_its_portals():
    res = resolve_portal(["LEADER", "MEMBER"])
    assert set(res.eligible_portals) == {"LEADER", "MEMBER"}
    assert check_portal_entry(["LEADER", "MEMBER"], "LEADER")[0]
    assert check_portal_entry(["LEADER", "MEMBER"], "MEMBER")[0]
    assert not check_portal_entry(["LEADER", "MEMBER"], "STAFF")[0]


def test_invalid_portal_value_rejected():
    assert check_portal_entry(["ADMIN"], "SUPERUSER") == (False, "PORTAL_INVALID")
    assert check_portal_entry(["ADMIN"], None) == (False, "PORTAL_INVALID")
    assert normalize_portal(" leader ") == "LEADER"
    assert normalize_portal("director") is None     # DIRECTOR is not a public portal


def test_director_is_viewer_profile_not_full_admin():
    res = resolve_portal(["DIRECTOR"])
    assert res.portal == "ADMIN" and res.profile == "ADMIN_VIEWER"
    assert res.legacy_roles == ("DIRECTOR",)
    # a real admin who also holds DIRECTOR is a full admin
    assert resolve_portal(["ADMIN", "DIRECTOR"]).profile == "ADMIN"


def test_super_admin_is_governance_with_no_portal_of_its_own():
    res = resolve_portal(["SUPER_ADMIN"])
    assert res.is_governance and res.eligible_portals == ("ADMIN",)


def test_session_on_non_admin_portal_loses_admin_authority():
    roles = ["ADMIN", "LEADER"]                       # dual-role row (should not exist, but defend)
    assert strip_admin_authority(roles, "LEADER") == {"LEADER"}
    assert strip_admin_authority(roles, "STAFF") == {"LEADER"}
    assert strip_admin_authority(roles, "ADMIN") == {"ADMIN", "LEADER"}
    assert strip_admin_authority(roles, None) == {"ADMIN", "LEADER"}   # pre-Phase-17 token: unchanged
