"""Phase 22 part 2: Leader meetings / attendance / absence follow-up, and server-side report export.

NOT YET RUN: written in a sandbox without fastapi / sqlalchemy / pytest. Run:
    pytest backend/tests/test_phase22_meetings_reports.py backend/tests/test_phase22_report_render.py
Expect to fix small fixture details (it reuses the Phase 18 / 20 / 22-part-1 helpers).
"""
import csv
import io
import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from backend.app.core.config import settings
from backend.app.models.financial import Payment
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.meeting import MeetingAttendance, MeetingSession
from backend.app.services.meeting_service import latest_commission_meeting_hold
from backend.app.models.system import AuditLog, Notification
from phase18_support import PW, p18  # noqa: F401
from test_phase20_portfolio import leader_headers, make_member, make_money, seed

MEET = "/api/v1/admin/meetings"
LMEET = "/api/v1/leader/meetings"
REP = "/api/v1/reports"


@pytest.fixture()
def env(p18):
    return p18


def hdr(env, email, portal):
    return {"Authorization": "Bearer " + env["token_for"](email, portal)}


def admin_h(env):
    return hdr(env, "p18admin@sriramcity.com", "ADMIN")


def when(days=3, hours=0):
    return (datetime.now(timezone.utc) + timedelta(days=days, hours=hours)).isoformat()


def body(**over):
    b = {"title": "Monthly Leaders meet", "first_starts_at": when(), "audience": "ALL_ACTIVE"}
    b.update(over)
    return b


def make(env, **over):
    r = env["client"].post(MEET, json=body(**over), headers=admin_h(env))
    assert r.status_code == 201, r.text
    return r.json()["data"]


def in_db(env, fn):
    S = env["Session"]()
    try:
        out = fn(S)
        S.commit()
        return out
    finally:
        S.close()


def start_session_in_past(env, session_id):
    in_db(env, lambda S: S.query(MeetingSession).filter_by(id=uuid.UUID(session_id)).update(
        {"starts_at": datetime.now(timezone.utc) - timedelta(hours=3), "ends_at": datetime.now(timezone.utc) - timedelta(hours=2)}))


# ================================================================== meetings: create / audience
def test_only_admin_with_permission_manages_meetings(env):
    c = env["client"]
    _, hl = leader_headers(env, 1)
    assert c.post(MEET, json=body()).status_code == 401
    assert c.post(MEET, json=body(), headers=hl).status_code == 403
    assert c.post(MEET, json=body(), headers=hdr(env, "p18staff@sriramcity.com", "STAFF")).status_code == 403
    assert c.post(MEET, json=body(), headers=hdr(env, "p18member@sriramcity.com", "MEMBER")).status_code == 403
    assert c.get(MEET, headers=hl).status_code == 403


def test_one_off_meeting_reaches_every_active_leader_once(env):
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    m = make(env)
    assert m["recurrence"] == "NONE" and m["session_count"] == 1
    for h in (ha, hb):
        d = env["client"].get(LMEET, headers=h).json()["data"]
        assert [s["meeting_title"] for s in d["upcoming"]] == ["Monthly Leaders meet"]
    n = in_db(env, lambda S: S.query(Notification).filter(Notification.dedupe_key == f"meeting:{m['id']}:invited").count())
    assert n == 2


def test_weekly_meeting_creates_dated_sessions_and_rejects_bad_schedules(env):
    c, h = env["client"], admin_h(env)
    first = datetime.now(timezone.utc) + timedelta(days=3)           # one fixed instant: repeat_until must not be computed earlier than it
    m = make(env, recurrence="WEEKLY", first_starts_at=first.isoformat(), repeat_until=(first + timedelta(days=21, hours=1)).isoformat())
    assert m["session_count"] == 4
    starts = [s["starts_at"] for s in m["sessions"]]
    assert starts == sorted(starts)
    assert c.post(MEET, json=body(recurrence="WEEKLY"), headers=h).status_code == 422                      # needs repeat_until
    assert c.post(MEET, json=body(repeat_until=when(days=10)), headers=h).status_code == 422               # one-off + repeat_until
    assert c.post(MEET, json=body(recurrence="WEEKLY", repeat_until=when(days=3 + 7 * 60)), headers=h).status_code == 422   # > 52
    assert c.post(MEET, json=body(first_starts_at=when(days=-1)), headers=h).status_code == 422             # in the past


def test_selected_audience_only_invites_chosen_active_leaders(env):
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    make(env, audience="SELECTED", leader_account_ids=[a["id"]])
    assert len(env["client"].get(LMEET, headers=ha).json()["data"]["upcoming"]) == 1
    assert env["client"].get(LMEET, headers=hb).json()["data"]["upcoming"] == []
    h = admin_h(env)
    assert env["client"].post(MEET, json=body(audience="SELECTED"), headers=h).status_code == 422                      # nobody chosen
    assert env["client"].post(MEET, json=body(audience="SELECTED", leader_account_ids=[str(uuid.uuid4())]), headers=h).status_code == 422
    assert env["client"].post(MEET, json=body(audience="ALL_ACTIVE", leader_account_ids=[a["id"]]), headers=h).status_code == 422


# ================================================================== attendance + follow-up
def test_attendance_flow_absence_followup_and_unmarked(env):
    c, h = env["client"], admin_h(env)
    a, ha = leader_headers(env, 1)
    b, _ = leader_headers(env, 2)
    cc, _ = leader_headers(env, 3)
    m = make(env)
    sid = m["sessions"][0]["id"]
    entries = {"entries": [{"leader_account_id": a["id"], "status": "PRESENT"},
                           {"leader_account_id": b["id"], "status": "ABSENT", "note": "No call received"}]}
    assert c.put(f"{MEET}/sessions/{sid}/attendance", json=entries, headers=h).status_code == 409        # not started yet
    start_session_in_past(env, sid)
    r = c.put(f"{MEET}/sessions/{sid}/attendance", json=entries, headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["data"]["present"] == 1 and r.json()["data"]["absent"] == 1 and r.json()["data"]["unmarked"] == 1   # nobody auto-absent
    detail = c.get(f"{MEET}/sessions/{sid}", headers=h).json()["data"]
    marks = {x["leader_id"]: x["status"] for x in detail["leaders"]}
    assert marks[a["login_id"]] == "PRESENT" and marks[b["login_id"]] == "ABSENT" and marks[cc["login_id"]] is None
    q = c.get(f"{MEET}/followups", headers=h).json()
    assert q["meta"]["total"] == 1 and q["data"][0]["followup_status"] == "OPEN"
    att_id = q["data"][0]["attendance_id"]
    r = c.patch(f"{MEET}/attendance/{att_id}/followup", json={"followup_status": "CONTACTED", "note": "Called, will join next"}, headers=h)
    assert r.status_code == 200 and r.json()["data"]["followup_status"] == "CONTACTED"
    assert c.get(f"{MEET}/followups", headers=h).json()["meta"]["total"] == 0                          # default filter is OPEN
    present_id = in_db(env, lambda S: str(S.query(MeetingAttendance).filter_by(status="PRESENT").first().id))
    assert c.patch(f"{MEET}/attendance/{present_id}/followup", json={"followup_status": "CLOSED"}, headers=h).status_code == 409
    assert c.get(LMEET, headers=ha).json()["data"]["my_attendance_counts"]["PRESENT"] == 1


def test_cannot_mark_a_leader_who_was_not_invited(env):
    a, _ = leader_headers(env, 1)
    b, _ = leader_headers(env, 2)
    m = make(env, audience="SELECTED", leader_account_ids=[a["id"]])
    sid = m["sessions"][0]["id"]
    start_session_in_past(env, sid)
    r = env["client"].put(f"{MEET}/sessions/{sid}/attendance", headers=admin_h(env),
                          json={"entries": [{"leader_account_id": b["id"], "status": "PRESENT"}]})
    assert r.status_code == 422


def test_cancelled_meeting_and_session(env):
    c, h = env["client"], admin_h(env)
    a, ha = leader_headers(env, 1)
    first = datetime.now(timezone.utc) + timedelta(days=3)
    m = make(env, recurrence="WEEKLY", first_starts_at=first.isoformat(), repeat_until=(first + timedelta(days=14, hours=1)).isoformat())
    s0, s1 = m["sessions"][0]["id"], m["sessions"][1]["id"]
    assert c.post(f"{MEET}/sessions/{s0}/cancel", headers=h).status_code == 200
    assert c.post(f"{MEET}/sessions/{s0}/cancel", headers=h).status_code == 409
    assert len(c.get(LMEET, headers=ha).json()["data"]["upcoming"]) == 2
    assert c.post(f"{MEET}/{m['id']}/cancel", headers=h).json()["data"]["sessions_cancelled"] == 2
    assert c.get(LMEET, headers=ha).json()["data"]["upcoming"] == []


def test_absence_never_touches_money_or_leader_status(env):
    """HARD RULE: marking absent changes nothing about the Leader's account, and the service has no money imports."""
    a, _ = leader_headers(env, 1)
    m = make(env)
    sid = m["sessions"][0]["id"]
    start_session_in_past(env, sid)
    for _ in range(3):
        env["client"].put(f"{MEET}/sessions/{sid}/attendance", headers=admin_h(env),
                          json={"entries": [{"leader_account_id": a["id"], "status": "ABSENT"}]})
    assert in_db(env, lambda S: S.get(LeaderAccount, uuid.UUID(a["id"])).status) == "ACTIVE"
    hold = in_db(env, lambda S: latest_commission_meeting_hold(S, uuid.UUID(a["id"])))
    assert hold and hold["meeting_id"] == m["id"]
    env["client"].put(f"{MEET}/sessions/{sid}/attendance", headers=admin_h(env),
                      json={"entries": [{"leader_account_id": a["id"], "status": "PRESENT"}]})
    assert in_db(env, lambda S: latest_commission_meeting_hold(S, uuid.UUID(a["id"]))) is None
    src = (Path(__file__).parents[1] / "app" / "services" / "meeting_service.py").read_text()
    imports = "\n".join(l for l in src.splitlines() if l.startswith(("import ", "from ")))
    for banned in ("brokerage", "channel_partner", "financial", "portfolio", "land_allocation", "refund"):
        assert banned not in imports.lower(), banned
    n = in_db(env, lambda S: S.query(Notification).filter(Notification.dedupe_key == f"meeting-session:{sid}:absent").count())
    assert n == 1                                                      # repeated marking does not spam the Leader


def test_leader_sees_only_own_meetings_view(env):
    a, ha = leader_headers(env, 1)
    d = env["client"].get(LMEET, headers=ha).json()["data"]
    assert set(d) == {"available", "upcoming", "past", "my_attendance_counts"}
    dash = env["client"].get("/api/v1/dashboard/leader", headers=ha).json()["data"]
    assert dash["meetings"]["available"] is True


# ================================================================== reports
def make_collections(env):
    """Two members, one verified payment each (with verified_at inside the default range)."""
    a, _ = leader_headers(env, 1)
    (reg1,) = seed(env, a["id"], 1)
    (reg2,) = seed(env, a["id"], 1)
    u1, h1 = make_member(env, reg1, "R1")
    u2, h2 = make_member(env, reg2, "R2")
    make_money(env, u1, "R1")
    make_money(env, u2, "R2")
    in_db(env, lambda S: S.query(Payment).update({"verified_at": datetime.now(timezone.utc)}))
    return (u1, h1), (u2, h2)


def accounts_h(env):
    env["make_user"]("acct22@example.com", ["ACCOUNTS"])
    return hdr(env, "acct22@example.com", "STAFF")


def test_report_list_depends_on_role(env):
    c = env["client"]
    names = lambda h: {r["name"] for r in c.get(REP, headers=h).json()["data"]}            # noqa: E731
    assert names(admin_h(env)) >= {"collections", "meeting-attendance"}
    assert names(accounts_h(env)) == {"collections"}
    assert names(hdr(env, "p18staff@sriramcity.com", "STAFF")) == set()
    assert c.get(REP).status_code == 401


def test_staff_without_permission_and_unknown_report_are_refused(env):
    c = env["client"]
    assert c.get(f"{REP}/collections/export", headers=hdr(env, "p18staff@sriramcity.com", "STAFF")).status_code == 403       # E4
    assert c.get(f"{REP}/collections/export", headers=hdr(env, "p18member@sriramcity.com", "MEMBER")).status_code == 403
    assert c.get(f"{REP}/nope/export", headers=admin_h(env)).status_code == 404


def test_collections_totals_equal_sql_and_formats_agree(env):
    make_collections(env)
    h = accounts_h(env)
    expected = in_db(env, lambda S: sum(float(p.amount) for p in S.query(Payment).filter(Payment.status.in_(("VERIFIED", "REFUNDED")))))
    r = env["client"].get(f"{REP}/collections/export", params={"format": "csv"}, headers=h)
    assert r.status_code == 200 and r.headers["cache-control"] == "no-store"
    text = r.content.decode("utf-8-sig")
    rows = list(csv.reader(io.StringIO(text)))
    data_rows = [x for x in rows if x and x[0].startswith("RC-")]
    assert len(data_rows) == 2
    total_line = next(x for x in rows if x and x[0] == "Verified collections (INR)")
    assert float(total_line[1].replace(",", "")) == expected
    assert all(re.fullmatch(r"X+\d{4}|", x[4]) for x in data_rows)             # mobile masked
    html = env["client"].get(f"{REP}/collections/export", params={"format": "html"}, headers=h)
    assert html.content.count(b"RC-R1") == 1 and html.content.count(b"RC-R2") == 1               # E8: same rows
    assert env["client"].get(f"{REP}/collections/export", params={"format": "pdf"}, headers=h).content[:4] == b"%PDF"
    xlsx = env["client"].get(f"{REP}/collections/export", params={"format": "xlsx"}, headers=h)
    assert xlsx.content[:2] == b"PK"


def test_member_ledger_is_only_own_rows(env):
    (u1, h1), (u2, h2) = make_collections(env)
    r = env["client"].get(f"{REP}/member-ledger/export", params={"format": "csv"}, headers=h1)
    assert r.status_code == 200
    text = r.content.decode("utf-8-sig")
    assert "TR-R1" in text and "TR-R2" not in text and "RC-R1" in text and "RC-R2" not in text       # E1 / E2
    assert env["client"].get(f"{REP}/collections/export", headers=h1).status_code == 403


def test_unmasked_is_refused_filename_audit_and_empty_file(env):
    c, h = env["client"], admin_h(env)
    assert c.get(f"{REP}/collections/export", params={"unmasked": "true"}, headers=h).status_code == 403          # E6
    r = c.get(f"{REP}/collections/export", params={"format": "csv", "date_from": "2020-01-01", "date_to": "2020-01-31"}, headers=h)
    assert "No records" in r.content.decode("utf-8-sig")                                                              # E9
    fname = re.search(r'filename="([^"]+)"', r.headers["content-disposition"]).group(1)
    assert re.fullmatch(r"[A-Za-z0-9 ._-]+", fname)                                                                  # E12
    n = in_db(env, lambda S: S.query(AuditLog).filter(AuditLog.action == "REPORT_EXPORTED").count())
    assert n == 1                                                                                                     # E11 (unmasked refusal wrote none)
    a = in_db(env, lambda S: S.query(AuditLog).filter(AuditLog.action == "REPORT_EXPORTED").first().new_values)
    assert a["rows"] == 0 and a["format"] == "csv" and a["filters"]["date_from"] == "2020-01-01"


def test_row_cap_and_rate_limit(env, monkeypatch):
    make_collections(env)
    h = accounts_h(env)
    monkeypatch.setattr(settings, "REPORT_EXPORT_MAX_ROWS", 1)
    r = env["client"].get(f"{REP}/collections/export", headers=h)
    assert r.status_code == 413 and "limit" in r.text.lower()                                                         # E10
    monkeypatch.setattr(settings, "REPORT_EXPORT_MAX_ROWS", 10000)
    monkeypatch.setattr(settings, "REPORT_EXPORT_PER_HOUR", 1)
    assert env["client"].get(f"{REP}/collections/export", headers=h).status_code == 200
    assert env["client"].get(f"{REP}/collections/export", headers=h).status_code == 429


def test_meeting_attendance_report(env):
    a, _ = leader_headers(env, 1)
    m = make(env)
    sid = m["sessions"][0]["id"]
    start_session_in_past(env, sid)
    env["client"].put(f"{MEET}/sessions/{sid}/attendance", headers=admin_h(env),
                      json={"entries": [{"leader_account_id": a["id"], "status": "ABSENT"}]})
    r = env["client"].get(f"{REP}/meeting-attendance/export", params={"format": "csv"}, headers=admin_h(env))
    text = r.content.decode("utf-8-sig")
    assert a["login_id"] in text and "ABSENT" in text and "brokerage" in text.lower() and "hold" in text.lower()
