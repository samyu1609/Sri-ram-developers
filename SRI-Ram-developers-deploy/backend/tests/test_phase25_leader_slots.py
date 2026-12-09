"""Phase 25 part 4: Admin-granted extra direct slots.

Run:  pytest backend/tests/test_phase25_leader_slots.py
Real HTTP calls, real tokens, isolated SQLite file DB.
"""
import pytest

from backend.app.core.config import settings
from backend.app.core.security import get_password_hash
from backend.app.models.member_onboarding import MemberRegistration
from phase18_support import PW, p18  # noqa: F401
from test_phase20_portfolio import leader_headers, seed

LEADERS = "/api/v1/admin/leaders"
ADM = "/api/v1/admin/member-registrations"
REASON = "Top performer, approved by management"


@pytest.fixture()
def env(p18):
    return p18


def pending(env, leader_id):
    """One PENDING_APPROVAL registration (all verification steps done) owned by the Leader."""
    return seed(env, leader_id, 1, status="PENDING_APPROVAL", password_hash=get_password_hash(PW))[0]


def approve(env, reg_id):
    r = env["client"].post(f"{ADM}/{reg_id}/approve", json={}, headers=env["admin"])
    assert r.status_code == 200, r.text
    S = env["Session"]()
    try:
        row = S.get(MemberRegistration, __import__("uuid").UUID(reg_id))
        return row.parent_registration_id, row.placement_side, row.tree_level, row.root_slot_no
    finally:
        S.close()


def slots(env, leader_id):
    r = env["client"].get(f"{LEADERS}/{leader_id}/slots", headers=env["admin"])
    assert r.status_code == 200, r.text
    return r.json()["data"]


def grant(env, leader_id, n=1, reason=REASON):
    return env["client"].post(f"{LEADERS}/{leader_id}/slots/grant", json={"extra_slots": n, "reason": reason}, headers=env["admin"])


def test_default_is_two_direct_slots_then_spillover(env):
    d, _ = leader_headers(env, 1)
    assert slots(env, d["id"])["allowed_slots"] == settings.LEADER_BASE_DIRECT_SLOTS == 2
    first, second, third = (approve(env, pending(env, d["id"])) for _ in range(3))
    assert first[0] is None and first[3] == 1 and first[2] == 1
    assert second[0] is None and second[3] == 2 and second[2] == 1
    # Third member goes UNDER the first, not into a third first-level slot.
    assert third[0] is not None and third[2] == 2 and third[3] is None
    s = slots(env, d["id"])
    assert s["used_slots"] == 2 and s["free_slots"] == 0


def test_grant_opens_next_first_level_slot(env):
    d, _ = leader_headers(env, 1)
    approve(env, pending(env, d["id"]))
    approve(env, pending(env, d["id"]))
    assert grant(env, d["id"], 1).status_code == 201
    s = slots(env, d["id"])
    assert s["allowed_slots"] == 3 and s["free_slots"] == 1
    nxt = approve(env, pending(env, d["id"]))
    assert nxt[0] is None and nxt[3] == 3 and nxt[2] == 1
    assert slots(env, d["id"])["free_slots"] == 0
    # slot is used up again: the following member spills over
    assert approve(env, pending(env, d["id"]))[0] is not None


def test_grant_validation_and_audit(env):
    d, _ = leader_headers(env, 1)
    c, adm = env["client"], env["admin"]
    assert grant(env, d["id"], 1, reason="short").status_code == 422
    assert grant(env, d["id"], 0).status_code == 422
    assert c.post(f"{LEADERS}/{d['id']}/slots/grant", json={"extra_slots": 1, "reason": REASON, "x": 1}, headers=adm).status_code == 422
    assert grant(env, d["id"], settings.LEADER_MAX_EXTRA_DIRECT_SLOTS + 1).status_code in (409, 422)
    assert grant(env, d["id"], settings.LEADER_MAX_EXTRA_DIRECT_SLOTS).status_code == 201
    assert grant(env, d["id"], 1).status_code == 409                       # beyond the cap
    hist = c.get(f"{LEADERS}/{d['id']}/slots", headers=adm).json()["data"]["grants"]
    assert len(hist) == 1 and hist[0]["reason"] == REASON and hist[0]["revoked"] is False
    # unknown Leader
    assert c.get(f"{LEADERS}/00000000-0000-0000-0000-000000000000/slots", headers=adm).status_code == 404


def test_only_admin_can_grant(env):
    d, lh = leader_headers(env, 1)
    c = env["client"]
    url = f"{LEADERS}/{d['id']}/slots/grant"
    body = {"extra_slots": 1, "reason": REASON}
    assert c.post(url, json=body).status_code == 401
    assert c.post(url, json=body, headers=lh).status_code == 403          # a Leader cannot open their own slots
    assert c.get(f"{LEADERS}/{d['id']}/slots", headers=lh).status_code == 403
    staff = {"Authorization": "Bearer " + env["token_for"]("p18staff@sriramcity.com", "STAFF")}
    assert c.post(url, json=body, headers=staff).status_code == 403


def test_grant_needs_active_leader(env):
    d = env["create"](1)                                                    # DRAFT
    assert grant(env, d["id"], 1).status_code == 409


def test_revoke_rules(env):
    d, _ = leader_headers(env, 1)
    c, adm = env["client"], env["admin"]
    approve(env, pending(env, d["id"]))
    approve(env, pending(env, d["id"]))
    g1 = grant(env, d["id"], 1).json()["data"]["grants"][0]["id"]
    approve(env, pending(env, d["id"]))                                     # occupies slot 3
    url = f"{LEADERS}/{d['id']}/slots/{g1}/revoke"
    assert c.post(url, json={"reason": "short"}, headers=adm).status_code == 422
    r = c.post(url, json={"reason": "Granted by mistake, please undo"}, headers=adm)
    assert r.status_code == 409, r.text
    # an unused grant can be revoked
    g2 = grant(env, d["id"], 1).json()["data"]["grants"][0]["id"]
    ok = c.post(f"{LEADERS}/{d['id']}/slots/{g2}/revoke", json={"reason": "Not needed any more after review"}, headers=adm)
    assert ok.status_code == 200 and ok.json()["data"]["allowed_slots"] == 3
    assert c.post(f"{LEADERS}/{d['id']}/slots/{g2}/revoke", json={"reason": "Trying to revoke twice now"}, headers=adm).status_code == 409
    # history keeps both grants
    assert len(slots(env, d["id"])["grants"]) == 2


def test_grants_are_audited(env):
    d, _ = leader_headers(env, 1)
    grant(env, d["id"], 2)
    gid = slots(env, d["id"])["grants"][0]["id"]
    env["client"].post(f"{LEADERS}/{d['id']}/slots/{gid}/revoke", json={"reason": "Reversed after management review"}, headers=env["admin"])
    from backend.app.models.system import AuditLog
    S = env["Session"]()
    try:
        actions = [a.action for a in S.query(AuditLog).filter(AuditLog.entity_name == "leader_slot_grants").all()]
    finally:
        S.close()
    assert "LEADER_SLOTS_GRANTED" in actions and "LEADER_SLOTS_REVOKED" in actions


def test_team_tree_shows_extra_first_level_members(env):
    d, lh = leader_headers(env, 1)
    approve(env, pending(env, d["id"]))
    approve(env, pending(env, d["id"]))
    grant(env, d["id"], 1)
    approve(env, pending(env, d["id"]))
    r = env["client"].get("/api/v1/leader/team/tree", headers=lh)
    assert r.status_code == 200, r.text
    assert len(r.json()["data"]["children"]) == 3
