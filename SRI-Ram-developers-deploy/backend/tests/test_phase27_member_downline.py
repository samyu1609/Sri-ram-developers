"""Phase 27 part 3: Member sees ONLY their own downline (+ payment status), and Member onboarding parity checks.

NOT EXECUTED in the build sandbox (no fastapi / sqlalchemy / pytest there). Written to run with:
    pytest backend/tests/test_phase27_member_downline.py
"""
import re
import uuid

import pytest

from backend.app.core.config import settings
from backend.app.models.member_onboarding import MemberRegistration
from phase18_support import PW, p18  # noqa: F401
from test_phase19_member_onboarding import (  # noqa: F401  (env = onboarding fixture with local_dev OTP outbox)
    ADM, MEMBER_PW, env, finish, invite_token, leader_headers, start, verify_both)
from test_phase20_portfolio import make_member, make_money, seed
from test_phase25_leader_team import add_milestone

DOWN = "/api/v1/member/downline"
FORBIDDEN_KEYS = ("paid", "balance", "agreed", "amount", "mobile", "email", "phone", "receipt", "registration_id", "booking",
                  "aadhaar", "pan", "password", "token")


def data(resp):
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def keys_of(obj, out=None):
    out = set() if out is None else out
    if isinstance(obj, dict):
        for k, v in obj.items():
            out.add(k.lower())
            keys_of(v, out)
    elif isinstance(obj, list):
        for i in obj:
            keys_of(i, out)
    return out


def flat(nodes):
    for n in nodes:
        yield n
        yield from flat(n["children"])


def build(env):
    """Leader A: A1 (L1 LEFT) -> C (L2 LEFT, overdue), D (L2 RIGHT, no booking); C -> E (L3 LEFT, paying).
    A2 (L1 RIGHT, paying). Leader B: F (L1 LEFT)."""
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    (a1,) = seed(env, a["id"], 1, tree_level=1, placement_side="LEFT", name="Alpha")
    (a2,) = seed(env, a["id"], 1, tree_level=1, placement_side="RIGHT", name="Bravo")
    (c,) = seed(env, a["id"], 1, tree_level=2, placement_side="LEFT", parent_registration_id=uuid.UUID(a1), name="Charlie")
    (d,) = seed(env, a["id"], 1, tree_level=2, placement_side="RIGHT", parent_registration_id=uuid.UUID(a1), name="Delta")
    (e,) = seed(env, a["id"], 1, tree_level=3, placement_side="LEFT", parent_registration_id=uuid.UUID(c), name="Echo")
    (f,) = seed(env, b["id"], 1, tree_level=1, placement_side="LEFT", name="Foxtrot")
    uid, hdr = {}, {}
    for key, reg in (("a1", a1), ("a2", a2), ("c", c), ("d", d), ("e", e), ("f", f)):
        uid[key], hdr[key] = make_member(env, reg, key)
    make_money(env, uid["c"], "c")
    add_milestone(env, "BK-c", due_in_days=-5)                      # unpaid + past due -> OVERDUE
    make_money(env, uid["e"], "e")                                  # booking, nothing overdue -> PAYING
    make_money(env, uid["a2"], "a2")
    return {"hdr": hdr, "uid": uid, "reg": dict(a1=a1, a2=a2, c=c, d=d, e=e, f=f)}


# ================================================================== access
def test_downline_is_member_only(env):
    c = env["client"]
    _, leader = leader_headers(env)
    staff = {"Authorization": "Bearer " + env["token_for"]("p18staff@sriramcity.com", "STAFF")}
    assert c.get(DOWN).status_code == 401
    assert c.get(DOWN, headers=staff).status_code == 403
    assert c.get(DOWN, headers=leader).status_code == 403


def test_member_without_approved_registration_gets_404(env):
    m = {"Authorization": "Bearer " + env["token_for"]("p18member@sriramcity.com", "MEMBER")}
    assert env["client"].get(DOWN, headers=m).status_code == 404


# ================================================================== content + isolation
def test_member_sees_only_own_subtree_with_payment_status(env):
    t = build(env)
    d = data(env["client"].get(DOWN, headers=t["hdr"]["a1"]))
    assert d["scope"] == "MEMBER_DOWNLINE" and d["me"]["level"] == 1 and d["total"] == 3
    names = {n["full_name"].split()[0]: n for n in flat(d["children"])}
    assert set(names) == {"Charlie", "Delta", "Echo"}                   # not Bravo (sibling branch), not Foxtrot (other Leader)
    assert names["Charlie"]["payment_status"] == "OVERDUE"
    assert names["Delta"]["payment_status"] == "NOT_STARTED"
    assert names["Echo"]["payment_status"] == "PAYING"
    assert names["Charlie"]["level"] == 1 and names["Echo"]["level"] == 2   # depth is relative to the caller
    assert d["counts"] == {"paying": 1, "overdue": 1, "not_started": 1}
    assert d["max_depth"] == 6 and d["deepest_filled"] == 2
    assert d["by_level"][0] == {"level": 1, "members": 2, "capacity": 2, "paying": 0, "overdue": 1, "not_started": 1}
    assert d["by_level"][1]["members"] == 1 and d["by_level"][1]["capacity"] == 4
    assert [n["side"] for n in d["children"]] == ["LEFT", "RIGHT"]


def test_member_a_cannot_see_member_b_or_other_leaders_members(env):
    t = build(env)
    c = env["client"]
    bravo = data(c.get(DOWN, headers=t["hdr"]["a2"]))                   # A2 has nobody below
    assert bravo["total"] == 0 and bravo["children"] == [] and bravo["counts"] == {"paying": 0, "overdue": 0, "not_started": 0}
    text = str(bravo)
    for name in ("Alpha", "Charlie", "Delta", "Echo", "Foxtrot"):
        assert name not in text
    foxtrot = data(c.get(DOWN, headers=t["hdr"]["f"]))
    assert foxtrot["total"] == 0 and "Charlie" not in str(foxtrot)
    echo = data(c.get(DOWN, headers=t["hdr"]["e"]))                     # a leaf member sees no upline either
    assert echo["total"] == 0 and "Alpha" not in str(echo) and "Charlie" not in str(echo)
    charlie = data(c.get(DOWN, headers=t["hdr"]["c"]))
    assert {n["full_name"].split()[0] for n in flat(charlie["children"])} == {"Echo"} and "Alpha" not in str(charlie)


def test_downline_never_exposes_money_or_contact_data(env):
    t = build(env)
    d = data(env["client"].get(DOWN, headers=t["hdr"]["a1"]))
    assert not (keys_of(d) & set(FORBIDDEN_KEYS)), keys_of(d) & set(FORBIDDEN_KEYS)
    text = str(d)
    assert "25000" not in text and "@example.com" not in text and "+919" not in text
    r = env["client"].get(DOWN, headers=t["hdr"]["a1"])
    assert r.headers["cache-control"] == "no-store"


def test_downline_takes_no_id_from_the_client(env):
    t = build(env)
    c = env["client"]
    other = t["reg"]["f"]
    r = c.get(DOWN, headers=t["hdr"]["a2"], params={"registration_id": other, "member_id": other, "user_id": t["uid"]["f"]})
    assert r.status_code == 200 and r.json()["data"]["total"] == 0 and "Foxtrot" not in r.text
    assert c.get(f"{DOWN}/{other}", headers=t["hdr"]["a2"]).status_code in (404, 405)


# ================================================================== onboarding parity (audit)
def test_onboarding_reference_id_to_second_login_with_id_and_password(env):
    """Reference ID -> details -> mobile OTP -> e-mail code -> password -> Admin approval -> Member ID -> ID + password login."""
    c = env["client"]
    leader, lh = leader_headers(env)
    r = c.post("/api/v1/member-registration/invitation/by-reference", json={"reference_id": leader["reference_id"]})
    assert r.status_code == 200, r.text
    rid, th = start(env, invite_token(env, lh))
    verify_both(env, rid, th)                                          # BOTH a mobile OTP and an e-mail code
    status = c.get(f"/api/v1/member-registration/{rid}/status", headers=th).json()["data"]
    assert status["mobile_verified"] and status["email_verified"] and status["member_login_id"] is None   # no ID before approval
    finish(env, rid, th)
    approved = c.post(f"{ADM}/{rid}/approve", json={}, headers=env["admin"])
    assert approved.status_code == 200, approved.text
    member_id = approved.json()["data"]["member_login_id"]
    assert re.fullmatch(r"MB-\d{6}-\d{4}", member_id)
    for _ in range(2):                                                  # first and "next visit" login
        assert env["login"](member_id, "MEMBER", MEMBER_PW).status_code == 200
    assert env["login"](member_id, "MEMBER", MEMBER_PW + "x").status_code in (400, 401)
    token = env["login"](member_id, "MEMBER", MEMBER_PW).json()["data"]["access_token"]
    assert data(c.get(DOWN, headers={"Authorization": f"Bearer {token}"}))["total"] == 0


def test_member_id_is_emailed_on_approval_without_any_secret(env, monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "LEADER_QA_OUTBOX_DIR", str(tmp_path / "mail"))
    c = env["client"]
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh))
    verify_both(env, rid, th)
    finish(env, rid, th)
    member_id = c.post(f"{ADM}/{rid}/approve", json={}, headers=env["admin"]).json()["data"]["member_login_id"]
    mail = (tmp_path / "mail" / f"member-{member_id}.txt").read_text()
    assert member_id in mail and "applicant1@example.com" in mail
    assert MEMBER_PW not in mail and "token" not in mail.lower() and "otp" not in mail.lower()


def test_approval_succeeds_even_if_the_member_id_mail_cannot_be_written(env, monkeypatch, tmp_path):
    blocker = tmp_path / "not-a-folder"
    blocker.write_text("x")
    monkeypatch.setattr(settings, "LEADER_QA_OUTBOX_DIR", str(blocker / "mail"))   # makedirs fails inside a file
    c = env["client"]
    _, lh = leader_headers(env)
    rid, th = start(env, invite_token(env, lh))
    verify_both(env, rid, th)
    finish(env, rid, th)
    r = c.post(f"{ADM}/{rid}/approve", json={}, headers=env["admin"])
    assert r.status_code == 200, r.text
    S = env["Session"]()
    try:
        assert S.query(MemberRegistration).filter_by(id=uuid.UUID(rid)).one().status == "APPROVED"
    finally:
        S.close()
