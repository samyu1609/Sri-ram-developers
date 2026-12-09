"""Phase 22: in-app notification centre and duplicate prevention.

Run with:  pytest backend/tests/test_phase22_notifications.py
NOT executed in the build sandbox (no fastapi / sqlalchemy there); only syntax-checked. Expect to fix small things.
"""
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from backend.app.models.system import Notification
from backend.app.services import notification_service as ns
from test_phase21_receipts import FIN, _setup, _submit, _verify
from test_security_rules import isolated_erp_env  # noqa: F401  (shared fixture)
from phase18_support import p18  # noqa: F401

NOTI = "/api/v1/notifications"


def _user_id(env, headers) -> str:
    return env["client"].get("/api/v1/auth/me", headers=headers).json()["data"]["id"]


def _seed(S, user_id, n, kind="INFO", start=None, read=False):
    """n notifications for a user, 1 hour apart, newest last."""
    db = S()
    try:
        base = start or datetime.now(timezone.utc) - timedelta(hours=n)
        for i in range(n):
            db.add(Notification(user_id=uuid.UUID(user_id), title=f"T{i}", message=f"M{i}", notification_type=kind,
                                is_read=read, created_at=base + timedelta(hours=i)))
        db.commit()
    finally:
        db.close()


# ------------------------------------------------------------------ duplicate prevention
def test_same_event_key_creates_one_notification_per_user(isolated_erp_env):
    env = isolated_erp_env
    uid_a = _user_id(env, env["create_user"]("n22a@sriramcity.com", "Nina A", "9842300101")[1])
    uid_b = _user_id(env, env["create_user"]("n22b@sriramcity.com", "Nina B", "9842300102")[1])
    db = env["SessionLocal"]()
    try:
        assert ns.create_notification(db, uuid.UUID(uid_a), "Hello", "Body", "PAYMENT", "payment:1:VERIFIED") is True
        db.commit()
        assert ns.create_notification(db, uuid.UUID(uid_a), "Hello", "Body", "PAYMENT", "payment:1:VERIFIED") is False   # retry
        assert ns.create_notification(db, uuid.UUID(uid_b), "Hello", "Body", "PAYMENT", "payment:1:VERIFIED") is True    # another person
        assert ns.create_notification(db, uuid.UUID(uid_a), "Hello", "Body", "PAYMENT", "payment:1:REJECTED") is True    # another event
        db.commit()
        assert db.query(Notification).filter(Notification.user_id == uuid.UUID(uid_a)).count() == 2
        # without a key nothing is de-duplicated (callers opt in)
        assert ns.create_notification(db, uuid.UUID(uid_a), "Plain", "x") and ns.create_notification(db, uuid.UUID(uid_a), "Plain", "x")
        db.commit()
        assert db.query(Notification).filter(Notification.user_id == uuid.UUID(uid_a), Notification.title == "Plain").count() == 2
    finally:
        db.close()


def test_database_itself_refuses_a_duplicate_key(isolated_erp_env):
    env = isolated_erp_env
    uid = _user_id(env, env["create_user"]("n22c@sriramcity.com", "Nina C", "9842300103")[1])
    db = env["SessionLocal"]()
    try:
        db.add(Notification(user_id=uuid.UUID(uid), title="A", message="m", dedupe_key="k1"))
        db.commit()
        db.add(Notification(user_id=uuid.UUID(uid), title="B", message="m", dedupe_key="k1"))
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
        db.add_all([Notification(user_id=uuid.UUID(uid), title="C", message="m"), Notification(user_id=uuid.UUID(uid), title="D", message="m")])
        db.commit()                                                     # several NULL keys are fine
    finally:
        db.close()


def test_a_payment_verification_notifies_the_buyer_exactly_once(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    p = _submit(ctx, "NEFT-N22-0001", 180000)
    assert _verify(ctx, p["id"]).status_code == 200
    assert _verify(ctx, p["id"]).status_code == 409                    # a retry / double click is refused ...
    S = ctx["S"]()
    try:
        titles = [n.title for n in S.query(Notification).filter(Notification.user_id == uuid.UUID(ctx["buyer_id"])).all()]
        assert titles.count("Payment verified - receipt issued") == 1   # ... and never notifies twice
    finally:
        S.close()
    bad = _submit(ctx, "NEFT-N22-0002", 1000)
    assert _verify(ctx, bad["id"], "REJECTED").status_code == 200
    r = ctx["client"].get(NOTI, params={"notification_type": "PAYMENT"}, headers=ctx["buyer"])
    assert r.status_code == 200
    titles = [n["title"] for n in r.json()["data"]]
    assert "Payment verified - receipt issued" in titles and "Payment could not be verified" in titles


# ------------------------------------------------------------------ the centre: list / filter / paginate
def test_list_is_paginated_filtered_and_private(isolated_erp_env):
    env = isolated_erp_env
    c = env["client"]
    uid_a, hdr_a = None, env["create_user"]("n22d@sriramcity.com", "Nina D", "9842300104")[1]
    hdr_b = env["create_user"]("n22e@sriramcity.com", "Nina E", "9842300105")[1]
    uid_a, uid_b = _user_id(env, hdr_a), _user_id(env, hdr_b)
    S = env["SessionLocal"]
    _seed(S, uid_a, 25)
    _seed(S, uid_a, 3, kind="MEETING", read=True)
    _seed(S, uid_b, 4)

    r = c.get(NOTI, params={"page": 1, "page_size": 10}, headers=hdr_a)
    body = r.json()
    assert r.status_code == 200 and len(body["data"]) == 10
    assert body["meta"]["total"] == 28 and body["meta"]["total_pages"] == 3 and body["meta"]["unread_count"] == 25
    assert [n["created_at"] for n in body["data"]] == sorted((n["created_at"] for n in body["data"]), reverse=True)
    assert len(c.get(NOTI, params={"page": 3, "page_size": 10}, headers=hdr_a).json()["data"]) == 8

    assert c.get(NOTI, params={"notification_type": "MEETING"}, headers=hdr_a).json()["meta"]["total"] == 3
    assert c.get(NOTI, params={"unread_only": True}, headers=hdr_a).json()["meta"]["total"] == 25
    assert c.get(NOTI, params={"notification_type": "bad type!"}, headers=hdr_a).status_code == 422
    assert c.get(NOTI, params={"page_size": 101}, headers=hdr_a).status_code == 422

    # nobody sees another person's notifications; unauthenticated is refused
    assert c.get(NOTI, headers=hdr_b).json()["meta"]["total"] == 4
    assert c.get(NOTI).status_code in (401, 403)


def test_date_range_is_inclusive_of_the_end_day(isolated_erp_env):
    env = isolated_erp_env
    hdr = env["create_user"]("n22f@sriramcity.com", "Nina F", "9842300106")[1]
    uid = _user_id(env, hdr)
    d1 = datetime(2026, 11, 10, 9, 0, tzinfo=timezone.utc)
    d2 = datetime(2026, 11, 11, 23, 30, tzinfo=timezone.utc)
    d3 = datetime(2026, 11, 12, 0, 5, tzinfo=timezone.utc)
    S = env["SessionLocal"]()
    try:
        for d in (d1, d2, d3):
            S.add(Notification(user_id=uuid.UUID(uid), title=d.isoformat(), message="m", created_at=d))
        S.commit()
    finally:
        S.close()
    c = env["client"]
    got = c.get(NOTI, params={"date_from": "2026-11-10", "date_to": "2026-11-11"}, headers=hdr).json()
    assert got["meta"]["total"] == 2                                   # 23:30 on the 11th is in, 00:05 on the 12th is out
    assert c.get(NOTI, params={"date_from": "2026-11-12"}, headers=hdr).json()["meta"]["total"] == 1


# ------------------------------------------------------------------ read state
def test_mark_one_and_mark_all_read_and_unread_count(isolated_erp_env):
    env = isolated_erp_env
    c = env["client"]
    hdr_a = env["create_user"]("n22g@sriramcity.com", "Nina G", "9842300107")[1]
    hdr_b = env["create_user"]("n22h@sriramcity.com", "Nina H", "9842300108")[1]
    uid_a, uid_b = _user_id(env, hdr_a), _user_id(env, hdr_b)
    _seed(env["SessionLocal"], uid_a, 5)
    _seed(env["SessionLocal"], uid_b, 2)

    assert c.get(f"{NOTI}/unread-count", headers=hdr_a).json()["data"]["unread_count"] == 5
    first = c.get(NOTI, headers=hdr_a).json()["data"][0]
    r = c.patch(f"{NOTI}/{first['id']}/read", headers=hdr_a)
    assert r.status_code == 200 and r.json()["data"]["is_read"] is True and r.json()["data"]["read_at"]
    assert c.patch(f"{NOTI}/{first['id']}/read", headers=hdr_a).status_code == 200      # idempotent
    assert c.get(f"{NOTI}/unread-count", headers=hdr_a).json()["data"]["unread_count"] == 4

    # another user's notification looks like it does not exist; it is not changed
    assert c.patch(f"{NOTI}/{first['id']}/read", headers=hdr_b).status_code == 404
    assert c.patch(f"{NOTI}/{uuid.uuid4()}/read", headers=hdr_a).status_code == 404

    done = c.post(f"{NOTI}/read-all", headers=hdr_a).json()["data"]
    assert done["marked"] == 4 and done["unread_count"] == 0
    assert c.get(f"{NOTI}/unread-count", headers=hdr_b).json()["data"]["unread_count"] == 2   # B untouched
    assert c.post(f"{NOTI}/read-all", headers=hdr_a).json()["data"]["marked"] == 0


def test_legacy_auth_notifications_route_still_works(isolated_erp_env):
    env = isolated_erp_env
    hdr = env["create_user"]("n22i@sriramcity.com", "Nina I", "9842300109")[1]
    _seed(env["SessionLocal"], _user_id(env, hdr), 2)
    r = env["client"].get("/api/v1/auth/notifications", headers=hdr)
    assert r.status_code == 200 and r.json()["meta"]["total"] == 2


# ------------------------------------------------------------------ Phase 22 part 1: more events carry a key
def test_payment_submission_and_booking_notify_the_buyer_once_each(isolated_erp_env):
    ctx = _setup(isolated_erp_env)
    S = ctx["S"]()
    try:
        def titles():
            S.expire_all()
            return [n.title for n in S.query(Notification).filter(Notification.user_id == uuid.UUID(ctx["buyer_id"])).all()]
        assert titles().count("Booking update") == 1                         # plot blocked -> one booking notice
        _submit(ctx, "NEFT-N22-0100", 5000)
        assert titles().count("Payment received - pending verification") == 1
    finally:
        S.close()


def test_member_rejection_notifies_the_leader_once_without_the_reason(p18):
    import sys
    from test_phase20_portfolio import leader_headers, seed
    lead, _ = leader_headers(p18, 1)
    (rid,) = seed(p18, lead["id"], 1, status="PENDING_APPROVAL")
    adm = p18["admin"]
    url = f"/api/v1/admin/member-registrations/{rid}/reject"
    assert p18["client"].post(url, json={"reason": "Documents are unreadable"}, headers=adm).status_code == 200
    assert p18["client"].post(url, json={"reason": "Documents are unreadable"}, headers=adm).status_code == 409   # retry refused
    S = p18["Session"]()
    try:
        from backend.app.models.leader_account import LeaderAccount
        uid = S.query(LeaderAccount).filter_by(login_id=lead["login_id"]).one().user_id
        rows = S.query(Notification).filter(Notification.user_id == uid, Notification.title == "Member registration rejected").all()
        assert len(rows) == 1 and "unreadable" not in rows[0].message
    finally:
        S.close()
