"""Phase 25 part 4C + 5: meeting reminders, Admin team view, stage rule, commission engine (gated), land holdings.

Run:  pytest backend/tests/test_phase25_part4c_part5.py
"""
import uuid
from datetime import date, datetime, timedelta, timezone

import pytest

from backend.app.core.config import settings
from backend.app.models.leader_commission import LeaderCommission
from backend.app.models.meeting import Meeting, MeetingAttendance, MeetingSession
from backend.app.models.system import AuditLog, Notification
from backend.app.services import meeting_reminder_service as rem
from phase18_support import p18  # noqa: F401
from test_phase20_portfolio import leader_headers, make_member, make_money, seed

OPS = "/api/v1/admin/leader-ops"
LEADER_OPS = "/api/v1/leader/ops"


@pytest.fixture()
def env(p18):
    p18["make_user"]("p18admin2@sriramcity.com", ["ADMIN"], login_id="ADM-P18B")
    p18["make_user"]("p18super@sriramcity.com", ["SUPER_ADMIN"], login_id="SUP-P18")
    p18["admin2"] = {"Authorization": "Bearer " + p18["token_for"]("p18admin2@sriramcity.com", "ADMIN")}
    p18["super"] = {"Authorization": "Bearer " + p18["token_for"]("p18super@sriramcity.com", "ADMIN")}
    return p18


def ok(r, code=200):
    assert r.status_code == code, r.text
    return r.json()["data"]


def audit_actions(env):
    S = env["Session"]()
    try:
        return {a.action for a in S.query(AuditLog).all()}
    finally:
        S.close()


def add_session(env, leader_ids, *, starts_in_hours=None, status="SCHEDULED", marks=None, title="Weekly review", days_ago=None):
    """Insert a meeting with one session directly. marks = {leader_id: 'PRESENT'|'ABSENT'|'EXCUSED'}"""
    S = env["Session"]()
    try:
        admin_id = S.query(Meeting.created_by).first()
        from backend.app.models.auth import User
        uid = S.query(User.id).filter(User.email == "p18admin@sriramcity.com").scalar()
        start = (datetime.now(timezone.utc) + timedelta(hours=starts_in_hours)) if starts_in_hours is not None \
            else datetime.now(timezone.utc) - timedelta(days=days_ago or 1)
        m = Meeting(title=title, first_starts_at=start, duration_minutes=60, recurrence="NONE", audience="ALL_ACTIVE", status="ACTIVE", created_by=uid)
        S.add(m)
        S.flush()
        s = MeetingSession(meeting_id=m.id, starts_at=start, ends_at=start + timedelta(hours=1), status=status)
        S.add(s)
        S.flush()
        for lid, st in (marks or {}).items():
            S.add(MeetingAttendance(session_id=s.id, leader_account_id=uuid.UUID(str(lid)), status=st, marked_by=uid))
        S.commit()
        return str(s.id)
    finally:
        S.close()


def notes(env, kind="MEETING"):
    S = env["Session"]()
    try:
        return [(n.title, n.message, n.dedupe_key) for n in S.query(Notification).filter(Notification.notification_type == kind).all()]
    finally:
        S.close()


# ================================================================== 4C: meeting reminders
def test_reminders_send_once_per_window_and_skip_far_future(env):
    d, _ = env["make_active"](1)
    near = add_session(env, [], starts_in_hours=23)
    add_session(env, [], starts_in_hours=60, title="Far away")
    r = ok(env["client"].post(f"{OPS}/meeting-reminders/run", headers=env["admin"]))
    assert r["sessions"] == 1 and r["reminders_created"] == 1
    again = ok(env["client"].post(f"{OPS}/meeting-reminders/run", headers=env["admin"]))
    assert again["reminders_created"] == 0 and again["already_sent"] == 1
    keys = [k for _, _, k in notes(env) if k and "remind" in k]
    assert keys == [f"meeting-session:{near}:remind:24"]


def test_reminder_moves_to_one_hour_window_and_ignores_cancelled(env):
    env["make_active"](1)
    sid = add_session(env, [], starts_in_hours=0.5)
    add_session(env, [], starts_in_hours=2, status="CANCELLED", title="Cancelled one")
    S = env["Session"]()
    try:
        r = rem.run_reminders(S)
        S.commit()
    finally:
        S.close()
    assert r["sessions"] == 1 and r["reminders_created"] == 1
    keys = [k for _, _, k in notes(env) if k and "remind" in k]
    assert keys == [f"meeting-session:{sid}:remind:1"]      # only the 1-hour window; the cancelled session got nothing


def test_reminders_require_admin_and_permission(env):
    assert env["client"].post(f"{OPS}/meeting-reminders/run").status_code == 401
    d, pw = env["make_active"](1)
    lh = {"Authorization": "Bearer " + env["login"](d["login_id"], "LEADER", pw).json()["data"]["access_token"]}
    assert env["client"].post(f"{OPS}/meeting-reminders/run", headers=lh).status_code == 403


# ================================================================== 4C: admin team view
def build_team(env):
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    (left,) = seed(env, a["id"], 1, tree_level=1, placement_side="LEFT", name="Left")
    (right,) = seed(env, a["id"], 1, tree_level=1, placement_side="RIGHT", name="Right")
    (other,) = seed(env, b["id"], 1, tree_level=1, placement_side="LEFT", name="Other")
    uid, mh = make_member(env, left, "c1")
    make_money(env, uid, "c1")
    return {"a": a, "ha": ha, "b": b, "hb": hb, "left": left, "right": right, "other": other, "uid": uid, "mh": mh}


def test_admin_sees_any_leaders_phase19_tree_with_money_even_when_leader_view_hides_it(env, monkeypatch):
    t = build_team(env)
    monkeypatch.setattr(settings, "LEADER_CAN_SEE_MEMBER_PAYMENTS", False)
    hidden = ok(env["client"].get("/api/v1/leader/team/tree", headers=t["ha"]))
    assert hidden["money_visible"] is False
    tree = ok(env["client"].get(f"{OPS}/leaders/{t['a']['id']}/team/tree", headers=env["admin"]))
    assert tree["money_visible"] is True and tree["summary"]["members"] == 2
    assert tree["summary"]["collected_total"] == "25000.00"
    det = ok(env["client"].get(f"{OPS}/leaders/{t['a']['id']}/team/members/{t['left']}", headers=env["admin"]))
    assert det["money_visible"] is True
    # a member that belongs to another Leader is a 404 under this Leader, same as unknown
    assert env["client"].get(f"{OPS}/leaders/{t['a']['id']}/team/members/{t['other']}", headers=env["admin"]).status_code == 404
    assert env["client"].get(f"{OPS}/leaders/{uuid.uuid4()}/team/tree", headers=env["admin"]).status_code == 404


def test_admin_team_view_is_admin_only(env):
    t = build_team(env)
    for h in (t["ha"], t["mh"]):
        assert env["client"].get(f"{OPS}/leaders/{t['a']['id']}/team/tree", headers=h).status_code == 403
    assert env["client"].get(f"{OPS}/leaders/{t['a']['id']}/team/tree").status_code == 401


# ================================================================== 4C: stage rule
def test_stage_blocked_until_level_filled_then_promotes_one_step(env):
    a, ha = leader_headers(env, 1)
    ev = ok(env["client"].get(f"{LEADER_OPS}/stage", headers=ha))
    assert ev["stage"] == 1 and ev["eligible"] is False
    assert [c["code"] for c in ev["checks"] if not c["ok"]] == ["LEVEL_FILLED"]
    r = env["client"].post(f"{OPS}/leaders/{a['id']}/stage/promote", json={}, headers=env["admin"])
    assert r.status_code == 409 and "STAGE_NOT_ELIGIBLE" in r.text and "Level 1" in r.text
    seed(env, a["id"], 2, tree_level=1, placement_side="LEFT")
    ev = ok(env["client"].get(f"{LEADER_OPS}/stage", headers=ha))
    assert ev["eligible"] is True, ev["checks"]
    p = ok(env["client"].post(f"{OPS}/leaders/{a['id']}/stage/promote", json={"note": "Level 1 complete"}, headers=env["admin"]))
    assert p["stage"] == 2 and p["history"][0]["to_stage"] == 2 and p["history"][0]["from_stage"] == 1
    # stage 2 now needs level 2 (4 slots): not eligible again, and a second promote is refused
    assert ok(env["client"].get(f"{LEADER_OPS}/stage", headers=ha))["eligible"] is False
    assert env["client"].post(f"{OPS}/leaders/{a['id']}/stage/promote", json={}, headers=env["admin"]).status_code == 409
    assert "LEADER_STAGE_PROMOTED" in audit_actions(env)


def test_stage_attendance_rule_uses_recent_meetings_and_excused_does_not_count_against(env):
    a, ha = leader_headers(env, 1)
    seed(env, a["id"], 2, tree_level=1, placement_side="LEFT")
    add_session(env, [], status="COMPLETED", marks={a["id"]: "ABSENT"}, days_ago=3, title="m1")
    add_session(env, [], status="COMPLETED", marks={a["id"]: "ABSENT"}, days_ago=2, title="m2")
    add_session(env, [], status="COMPLETED", marks={a["id"]: "PRESENT"}, days_ago=1, title="m3")
    ev = ok(env["client"].get(f"{LEADER_OPS}/stage", headers=ha))
    att = next(c for c in ev["checks"] if c["code"] == "ATTENDANCE")
    assert att["ok"] is False and ev["attendance"]["percent"] == 33
    # an excused one changes nothing about the ratio of counted meetings
    add_session(env, [], status="COMPLETED", marks={a["id"]: "EXCUSED"}, days_ago=0, title="m4")
    assert ok(env["client"].get(f"{LEADER_OPS}/stage", headers=ha))["attendance"]["excused"] == 1


def test_stage_never_skips_and_top_stage_is_final(env, monkeypatch):
    a, ha = leader_headers(env, 1)
    monkeypatch.setattr(settings, "LEADER_MAX_STAGE", 1)
    ev = ok(env["client"].get(f"{LEADER_OPS}/stage", headers=ha))
    assert ev["at_top"] is True and ev["eligible"] is False
    r = env["client"].post(f"{OPS}/leaders/{a['id']}/stage/promote", json={}, headers=env["admin"])
    assert r.status_code == 409 and "STAGE_AT_TOP" in r.text


# ================================================================== 5: commission engine gate
def booked_member(env, n=1, tag="k1"):
    a, ha = leader_headers(env, n)
    (reg,) = seed(env, a["id"], 1, tree_level=1, placement_side="LEFT", name=f"Buyer{tag}")
    uid, mh = make_member(env, reg, tag)
    make_money(env, uid, tag)
    S = env["Session"]()
    try:
        from backend.app.models.land_allocation import PlotBooking
        bid = str(S.query(PlotBooking).filter_by(booking_number=f"BK-{tag}").one().id)
    finally:
        S.close()
    return {"a": a, "ha": ha, "reg": reg, "uid": uid, "mh": mh, "booking": bid}


def switch_on(env, monkeypatch):
    monkeypatch.setattr(settings, "COMMISSION_ENGINE_ENABLED", True)
    ok(env["client"].post(f"{OPS}/commission/signoff", json={"reference": "OPINION-2026-07", "signed_by_name": "Adv. Test Counsel"},
                          headers=env["super"]))


def test_engine_needs_flag_and_signoff(env, monkeypatch):
    assert settings.COMMISSION_ENGINE_ENABLED is True            # switch is on by default now
    monkeypatch.setattr(settings, "COMMISSION_ENGINE_ENABLED", False)
    t = booked_member(env)
    st = ok(env["client"].get(f"{OPS}/commission/engine", headers=env["admin"]))
    assert st["enabled"] is False and "switched off" in st["blocked_reason"]
    r = env["client"].post(f"{OPS}/commissions/calculate", json={"booking_id": t["booking"]}, headers=env["admin"])
    assert r.status_code == 409 and "COMMISSION_ENGINE_OFF" in r.text
    monkeypatch.setattr(settings, "COMMISSION_ENGINE_ENABLED", True)
    st = ok(env["client"].get(f"{OPS}/commission/engine", headers=env["admin"]))
    assert st["enabled"] is False and "legal sign-off" in st["blocked_reason"]
    assert env["client"].post(f"{OPS}/commissions/calculate", json={"booking_id": t["booking"]}, headers=env["admin"]).status_code == 409


def test_only_super_admin_records_or_revokes_signoff(env, monkeypatch):
    monkeypatch.setattr(settings, "COMMISSION_ENGINE_ENABLED", True)
    body = {"reference": "OPINION-2026-07", "signed_by_name": "Adv. Test Counsel"}
    assert env["client"].post(f"{OPS}/commission/signoff", json=body, headers=env["admin"]).status_code == 403
    assert env["client"].post(f"{OPS}/commission/signoff", json={"reference": "x", "signed_by_name": "y"}, headers=env["super"]).status_code == 422
    assert ok(env["client"].post(f"{OPS}/commission/signoff", json=body, headers=env["super"]))["enabled"] is True
    assert env["client"].post(f"{OPS}/commission/signoff", json=body, headers=env["super"]).status_code == 409
    assert env["client"].post(f"{OPS}/commission/signoff/revoke", json={"reason": "Counsel withdrew opinion"}, headers=env["admin"]).status_code == 403
    assert ok(env["client"].post(f"{OPS}/commission/signoff/revoke", json={"reason": "Counsel withdrew opinion"}, headers=env["super"]))["enabled"] is False
    assert {"COMMISSION_SIGNOFF_RECORDED", "COMMISSION_SIGNOFF_REVOKED"} <= audit_actions(env)


def test_commission_is_single_level_on_real_sale_with_tds_and_maker_checker(env, monkeypatch):
    t = booked_member(env)
    switch_on(env, monkeypatch)
    pv = ok(env["client"].get(f"{OPS}/commissions/preview/{t['booking']}", headers=env["admin"]))
    assert pv["possible"] is True and pv["gross_amount"] == "2000.00" and pv["tds_amount"] == "100.00" and pv["net_amount"] == "1900.00"
    c = ok(env["client"].post(f"{OPS}/commissions/calculate", json={"booking_id": t["booking"]}, headers=env["admin"]), 201)
    assert c["status"] == "CALCULATED" and c["leader_id"] == t["a"]["id"] and c["base_amount"] == "100000.00"
    # one record per booking
    assert env["client"].post(f"{OPS}/commissions/calculate", json={"booking_id": t["booking"]}, headers=env["admin2"]).status_code == 409
    cid = c["id"]
    # same Admin cannot approve their own calculation
    assert env["client"].post(f"{OPS}/commissions/{cid}/decision", json={"decision": "APPROVE"}, headers=env["admin"]).status_code == 403
    # cannot pay before approval
    assert env["client"].post(f"{OPS}/commissions/{cid}/decision", json={"decision": "PAY", "payout_reference": "UTR1"}, headers=env["admin2"]).status_code == 409
    assert ok(env["client"].post(f"{OPS}/commissions/{cid}/decision", json={"decision": "APPROVE"}, headers=env["admin2"]))["status"] == "APPROVED"
    assert env["client"].post(f"{OPS}/commissions/{cid}/decision", json={"decision": "PAY"}, headers=env["admin2"]).status_code == 422
    paid = ok(env["client"].post(f"{OPS}/commissions/{cid}/decision", json={"decision": "PAY", "payout_reference": "UTR998877"}, headers=env["admin2"]))
    assert paid["status"] == "PAID" and paid["payout_reference"] == "UTR998877"
    mine = ok(env["client"].get(f"{LEADER_OPS}/commissions", headers=t["ha"]))
    assert mine["totals_net"]["paid"] == "1900.00" and len(mine["items"]) == 1
    assert {"LEADER_COMMISSION_CALCULATED", "LEADER_COMMISSION_APPROVED", "LEADER_COMMISSION_PAID"} <= audit_actions(env)


def test_commission_needs_ten_percent_paid_and_an_approved_member(env, monkeypatch):
    t = booked_member(env)
    switch_on(env, monkeypatch)
    from backend.app.models.land_allocation import PlotBooking
    S = env["Session"]()
    try:
        S.query(PlotBooking).filter_by(booking_number="BK-k1").update({"total_paid_amount": 5000, "pending_balance": 95000})
        S.commit()
    finally:
        S.close()
    r = env["client"].post(f"{OPS}/commissions/calculate", json={"booking_id": t["booking"]}, headers=env["admin"])
    assert r.status_code == 409 and "COMMISSION_NOT_ELIGIBLE" in r.text
    # a booking by someone who is not any Leader's approved member earns nobody a commission
    uid = env["make_user"]("walkin@example.com", ["MEMBER"], login_id="MB-WALK")
    make_money(env, uid, "w1")
    S = env["Session"]()
    try:
        bid = str(S.query(PlotBooking).filter_by(booking_number="BK-w1").one().id)
    finally:
        S.close()
    r = env["client"].post(f"{OPS}/commissions/calculate", json={"booking_id": bid}, headers=env["admin"])
    assert r.status_code == 409 and "not an approved Member" in r.text


def test_missed_meeting_holds_approval_until_a_later_present_mark(env, monkeypatch):
    t = booked_member(env)
    switch_on(env, monkeypatch)
    cid = ok(env["client"].post(f"{OPS}/commissions/calculate", json={"booking_id": t["booking"]}, headers=env["admin"]), 201)["id"]
    add_session(env, [], status="COMPLETED", marks={t["a"]["id"]: "ABSENT"}, days_ago=2, title="missed")
    r = env["client"].post(f"{OPS}/commissions/{cid}/decision", json={"decision": "APPROVE"}, headers=env["admin2"])
    assert r.status_code == 409 and "COMMISSION_MEETING_HOLD" in r.text
    mine = ok(env["client"].get(f"{LEADER_OPS}/commissions", headers=t["ha"]))
    assert mine["meeting_hold"]["title"] == "missed"
    add_session(env, [], status="COMPLETED", marks={t["a"]["id"]: "PRESENT"}, days_ago=1, title="attended")
    assert ok(env["client"].post(f"{OPS}/commissions/{cid}/decision", json={"decision": "APPROVE"}, headers=env["admin2"]))["status"] == "APPROVED"


def test_revoking_signoff_stops_approvals_and_reject_needs_reason(env, monkeypatch):
    t = booked_member(env)
    switch_on(env, monkeypatch)
    cid = ok(env["client"].post(f"{OPS}/commissions/calculate", json={"booking_id": t["booking"]}, headers=env["admin"]), 201)["id"]
    ok(env["client"].post(f"{OPS}/commission/signoff/revoke", json={"reason": "Counsel withdrew opinion"}, headers=env["super"]))
    r = env["client"].post(f"{OPS}/commissions/{cid}/decision", json={"decision": "APPROVE"}, headers=env["admin2"])
    assert r.status_code == 409 and "COMMISSION_ENGINE_OFF" in r.text
    assert env["client"].post(f"{OPS}/commissions/{cid}/decision", json={"decision": "REJECT", "reason": "short"}, headers=env["admin2"]).status_code == 422
    rj = ok(env["client"].post(f"{OPS}/commissions/{cid}/decision", json={"decision": "REJECT", "reason": "Engine stopped by legal"}, headers=env["admin2"]))
    assert rj["status"] == "REJECTED"


def test_leader_sees_only_own_commissions_and_member_cannot_read(env, monkeypatch):
    t1 = booked_member(env, 1, "k1")
    t2 = booked_member(env, 2, "k2")
    switch_on(env, monkeypatch)
    ok(env["client"].post(f"{OPS}/commissions/calculate", json={"booking_id": t1["booking"]}, headers=env["admin"]), 201)
    ok(env["client"].post(f"{OPS}/commissions/calculate", json={"booking_id": t2["booking"]}, headers=env["admin"]), 201)
    assert len(ok(env["client"].get(f"{LEADER_OPS}/commissions", headers=t1["ha"]))["items"]) == 1
    assert env["client"].get(f"{LEADER_OPS}/commissions", headers=t1["mh"]).status_code == 403


# ================================================================== 5: land holdings
def land_body(**o):
    d = {"description": "Plot 12, Green Layout - company holding", "amount": "250000", "invested_on": date.today().isoformat(),
         "reference_number": "DEED-77"}
    d.update(o)
    return d


def test_land_holding_record_verify_by_second_admin_and_visibility(env):
    t = build_team(env)
    lid = t["a"]["id"]
    rec = ok(env["client"].post(f"{OPS}/leaders/{lid}/land", json=land_body(member_registration_id=t["left"]), headers=env["admin"]), 201)
    assert rec["holder_type"] == "MEMBER" and rec["status"] == "RECORDED"
    # unverified entries are invisible to the Leader and Member
    assert ok(env["client"].get(f"{LEADER_OPS}/land", headers=t["ha"]))["items"] == []
    assert ok(env["client"].get("/api/v1/member/land", headers=t["mh"]))["items"] == []
    assert env["client"].post(f"{OPS}/land/{rec['id']}/decision", json={"decision": "VERIFY"}, headers=env["admin"]).status_code == 403
    assert ok(env["client"].post(f"{OPS}/land/{rec['id']}/decision", json={"decision": "VERIFY"}, headers=env["admin2"]))["status"] == "VERIFIED"
    lv = ok(env["client"].get(f"{LEADER_OPS}/land", headers=t["ha"]))
    assert lv["verified_total"] == "250000.00" and len(lv["items"]) == 1
    mv = ok(env["client"].get("/api/v1/member/land", headers=t["mh"]))
    assert mv["verified_total"] == "250000.00"
    # another Leader never sees it
    assert ok(env["client"].get(f"{LEADER_OPS}/land", headers=t["hb"]))["items"] == []
    c = ok(env["client"].post(f"{OPS}/land/{rec['id']}/decision", json={"decision": "CANCEL", "reason": "Entered against wrong plot"}, headers=env["admin"]))
    assert c["status"] == "CANCELLED"
    assert ok(env["client"].get(f"{LEADER_OPS}/land", headers=t["ha"]))["items"] == []
    assert {"LEADER_LAND_RECORDED", "LEADER_LAND_VERIFIED", "LEADER_LAND_CANCELLED"} <= audit_actions(env)


def test_land_holding_validation_and_member_scope(env):
    t = build_team(env)
    lid = t["a"]["id"]
    c = env["client"]
    assert c.post(f"{OPS}/leaders/{lid}/land", json=land_body(amount="0"), headers=env["admin"]).status_code == 422
    assert c.post(f"{OPS}/leaders/{lid}/land", json=land_body(invested_on=(date.today() + timedelta(days=3)).isoformat()), headers=env["admin"]).status_code == 422
    # a member of ANOTHER Leader cannot be attached to this Leader's holding
    assert c.post(f"{OPS}/leaders/{lid}/land", json=land_body(member_registration_id=t["other"]), headers=env["admin"]).status_code == 422
    own = ok(c.post(f"{OPS}/leaders/{lid}/land", json=land_body(), headers=env["admin"]), 201)
    assert own["holder_type"] == "LEADER"
    assert len(ok(c.get(f"{OPS}/leaders/{lid}/land", headers=env["admin"]))["items"]) == 1
    assert c.post(f"{OPS}/land/{own['id']}/decision", json={"decision": "CANCEL", "reason": "short"}, headers=env["admin"]).status_code == 422
    assert c.post(f"{OPS}/leaders/{lid}/land", json=land_body(), headers=t["ha"]).status_code == 403
