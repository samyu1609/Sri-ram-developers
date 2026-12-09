"""Phase 27 part 5: rule audit - one test per business rule in the owner's brief that was not pinned down end to end.

Rules covered here (the rest already have their own files, listed in docs/rework/PHASE_27_PART4_5_DASHBOARDS_AND_RULE_AUDIT.md):
  R1  order-wise Leader number = order of FIRST verified Rs 50,000 fee, not order of creation; 32 Leaders -> 1..32, no gaps
  R2  only 2 direct slots; the 3rd+ member spills under the first two; only an Admin can open an extra slot
  R3  stage n -> n+1 needs level n filled AND the attendance rule; the Admin promotes one step at a time
  R4  128 members per Leader: the 128th is counted, nothing remains, and a second Leader's team is untouched

Run:  pytest backend/tests/test_phase27_rule_audit.py
Real HTTP calls, isolated SQLite file DB (same fixtures as the phase 25 tests).
"""
from datetime import date

import uuid

import pytest

from backend.app.core.config import settings
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.member_onboarding import MemberRegistration
from backend.app.services.member_onboarding_service import leader_stats
from phase18_support import p18  # noqa: F401
from test_phase20_portfolio import leader_headers, seed
from test_phase25_leader_slots import approve, grant, pending, slots
from test_phase25_part4c_part5 import add_session

L = "/api/v1/admin/leaders"
OPS = "/api/v1/admin/leader-ops"
LEADER_OPS = "/api/v1/leader/ops"


@pytest.fixture()
def env(p18, monkeypatch):
    monkeypatch.setattr(settings, "LEADER_FEE_REQUIRED", True)
    p18["make_user"]("p18admin2@sriramcity.com", ["ADMIN"], login_id="ADM-P18B")
    p18["admin2"] = {"Authorization": "Bearer " + p18["token_for"]("p18admin2@sriramcity.com", "ADMIN")}
    return p18


def _fee(env, leader_id, n):
    """Record the exact Rs 50,000 fee (admin) and verify it with the second Admin (maker-checker)."""
    body = {"amount": str(settings.LEADER_JOINING_FEE), "method": "BANK_TRANSFER", "reference_number": f"UTR27{n:06d}",
            "received_on": date.today().isoformat()}
    r = env["client"].post(f"{L}/{leader_id}/fee", json=body, headers=env["admin"])
    assert r.status_code in (200, 201), r.text
    fee_id = r.json()["data"]["id"]
    v = env["client"].post(f"{L}/{leader_id}/fee/{fee_id}/decision", json={"decision": "VERIFY"}, headers=env["admin2"])
    assert v.status_code == 200, v.text


def _order_nos(env):
    S = env["Session"]()
    try:
        return {str(a.id): a.order_no for a in S.query(LeaderAccount).all()}
    finally:
        S.close()


# ------------------------------------------------------------------ R1 order-wise Leader number
def test_order_no_follows_fee_verification_order_not_creation_order(env):
    made = [env["create"](n) for n in (1, 2, 3)]
    assert set(_order_nos(env).values()) == {None}                     # created leaders have no number yet
    for pos, idx in enumerate((2, 0, 1), start=1):                      # third-created pays first, then first, then second
        _fee(env, made[idx]["id"], pos)
    nos = _order_nos(env)
    assert [nos[made[i]["id"]] for i in (2, 0, 1)] == [1, 2, 3]


def test_thirty_two_leaders_get_numbers_one_to_thirty_two_without_gaps_or_repeats(env):
    ids = [env["create"](n)["id"] for n in range(1, 33)]
    for n, lid in enumerate(reversed(ids), start=1):
        _fee(env, lid, n)
    values = sorted(_order_nos(env).values())
    assert values == list(range(1, 33))


# ------------------------------------------------------------------ R2 two direct slots + Admin unlock
def test_binary_spillover_fills_level_two_before_level_three_and_only_admin_opens_slots(env):
    d, ha = leader_headers(env, 1)
    placed = [approve(env, pending(env, d["id"])) for _ in range(6)]
    levels = sorted(p[2] for p in placed)
    assert levels == [1, 1, 2, 2, 2, 2]                                  # 2 direct, then the 4 slots of level 2
    assert slots(env, d["id"])["free_slots"] == 0
    # a Leader (or anyone who is not an Admin) cannot open an extra slot
    r = env["client"].post(f"{L}/{d['id']}/slots/grant", json={"extra_slots": 1, "reason": "I want more members please"}, headers=ha)
    assert r.status_code in (401, 403)
    assert slots(env, d["id"])["allowed_slots"] == 2
    # after the Admin opens one, the next new member takes the new first-level slot (root_slot_no 3)
    assert grant(env, d["id"], 1).status_code in (200, 201)
    nxt = approve(env, pending(env, d["id"]))
    assert nxt[0] is None and nxt[2] == 1 and nxt[3] == 3


# ------------------------------------------------------------------ R3 stage rule: level filled AND attendance
def test_stage_needs_level_filled_and_attendance_and_moves_one_step_at_a_time(env, monkeypatch):
    a, ha = leader_headers(env, 1)
    seed(env, a["id"], 2, tree_level=1, placement_side="LEFT")
    # level 1 full, but the last completed meeting was missed -> still blocked (attendance rule, not the tree)
    add_session(env, [], status="COMPLETED", marks={a["id"]: "ABSENT"}, days_ago=2, title="missed")
    ev = env["client"].get(f"{LEADER_OPS}/stage", headers=ha).json()["data"]
    assert ev["eligible"] is False and [c["code"] for c in ev["checks"] if not c["ok"]] == ["ATTENDANCE"]
    r = env["client"].post(f"{OPS}/leaders/{a['id']}/stage/promote", json={}, headers=env["admin"])
    assert r.status_code == 409 and "STAGE_NOT_ELIGIBLE" in r.text
    # the window is the last N meetings: with a 1-meeting window a later PRESENT clears the block
    monkeypatch.setattr(settings, "LEADER_STAGE_ATTENDANCE_WINDOW", 1)
    add_session(env, [], status="COMPLETED", marks={a["id"]: "PRESENT"}, days_ago=1, title="attended")
    p = env["client"].post(f"{OPS}/leaders/{a['id']}/stage/promote", json={"note": "ok"}, headers=env["admin"])
    assert p.status_code == 200, p.text
    assert p.json()["data"]["stage"] == 2
    # stage 3 needs level 2 (4 slots): three of four is not enough, the fourth makes it eligible
    seed(env, a["id"], 3, tree_level=2, placement_side="LEFT")
    assert env["client"].get(f"{LEADER_OPS}/stage", headers=ha).json()["data"]["eligible"] is False
    seed(env, a["id"], 1, tree_level=2, placement_side="RIGHT")
    p = env["client"].post(f"{OPS}/leaders/{a['id']}/stage/promote", json={}, headers=env["admin"])
    assert p.status_code == 200, p.text
    hist = p.json()["data"]["history"]
    assert sorted((h["from_stage"], h["to_stage"]) for h in hist) == [(1, 2), (2, 3)]


# ------------------------------------------------------------------ R4 128 members per Leader
def test_leader_capacity_is_128_and_teams_do_not_mix(env):
    a, _ = leader_headers(env, 1)
    b, _ = leader_headers(env, 2)
    seed(env, a["id"], 127, status="APPROVED")
    seed(env, b["id"], 5, status="APPROVED")
    S = env["Session"]()
    try:
        la, lb = S.get(LeaderAccount, uuid.UUID(a["id"])), S.get(LeaderAccount, uuid.UUID(b["id"]))
        assert leader_stats(S, la)["available_capacity"] == 1
        assert leader_stats(S, lb)["assigned_customers"] == 5
    finally:
        S.close()
    seed(env, a["id"], 1, status="APPROVED")
    S = env["Session"]()
    try:
        la = S.get(LeaderAccount, uuid.UUID(a["id"]))
        st = leader_stats(S, la)
        assert st["assigned_customers"] == 128 and st["available_capacity"] == 0
        assert S.query(MemberRegistration).filter(MemberRegistration.leader_account_id == la.id).count() == 128
    finally:
        S.close()
