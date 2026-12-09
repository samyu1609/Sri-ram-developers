"""Phase 18 - Leader Login ID / Reference ID generation (see docs/rework/PHASE_18_ID_GENERATION_TESTS.md)."""
import re
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, IntegrityError

from backend.app.core.config import settings
from backend.app.models.auth import User
from backend.app.models.leader_account import LeaderAccount
from backend.app.schemas.leader import LeaderCreate
from backend.app.services import leader_service as svc
from backend.app.services.leader_id_service import allocate_leader_ids, format_ids, peek_counter
from phase18_support import BASE, leader_payload, p18  # noqa: F401

IST = ZoneInfo("Asia/Kolkata")
LOGIN_RE = re.compile(r"^SL-\d{6}-\d{3,}$")
REF_RE = re.compile(r"^SM-\d{6}-\d{3,}$")


def _svc_create(env, n, now=None):
    s = env["Session"]()
    try:
        admin = s.query(User).filter(User.login_id == "ADM-P18").one()
        return svc.create_leader(s, admin, LeaderCreate(**leader_payload(n)), now=now)
    finally:
        s.close()


def _ids(env):
    s = env["Session"]()
    try:
        return [(a.login_id, a.reference_id) for a in s.query(LeaderAccount).order_by(LeaderAccount.id_period, LeaderAccount.id_seq)]
    finally:
        s.close()


def test_format_and_shared_number(p18):
    d = p18["create"](1)
    assert LOGIN_RE.match(d["login_id"]) and REF_RE.match(d["reference_id"])
    assert d["login_id"].split("-")[1:] == d["reference_id"].split("-")[1:]
    assert d["login_id"].startswith("SL-") and d["reference_id"].startswith("SM-")
    assert d["login_id"].endswith("-001")


def test_example_format_from_brief():
    ids = format_ids("202612", 1)
    assert (ids.login_id, ids.reference_id) == ("SL-202612-001", "SM-202612-001")


def test_sequential_within_month(p18):
    got = [p18["create"](n)["login_id"] for n in range(1, 6)]
    assert [g.rsplit("-", 1)[1] for g in got] == ["001", "002", "003", "004", "005"]


def test_yyyymm_comes_from_server_clock_not_client(p18):
    expect = datetime.now(IST).strftime("%Y%m")
    d = p18["create"](1)
    assert d["login_id"].split("-")[1] == expect
    # a client cannot steer the generated parts
    for field, value in (("login_id", "SL-199901-001"), ("reference_id", "SM-199901-001"), ("id_period", "199901"),
                         ("id_seq", 7), ("created_at", "1999-01-01T00:00:00Z"), ("status", "ACTIVE"), ("user_id", "x")):
        r = p18["client"].post(BASE, json=leader_payload(2, **{field: value}), headers=p18["admin"])
        assert r.status_code == 422, (field, r.text)


def test_month_rollover_uses_business_calendar_and_restarts_per_month(p18):
    dec_last = datetime(2026, 12, 31, 23, 59, tzinfo=IST)
    jan_first = datetime(2027, 1, 1, 0, 0, tzinfo=IST)
    a = _svc_create(p18, 1, now=dec_last)
    b = _svc_create(p18, 2, now=dec_last)
    c = _svc_create(p18, 3, now=jan_first)
    assert (a.login_id, b.login_id, c.login_id) == ("SL-202612-001", "SL-202612-002", "SL-202701-001")
    # going back to a month that already has numbers continues it, it never restarts at 001
    d = _svc_create(p18, 4, now=dec_last)
    assert d.login_id == "SL-202612-003"


def test_utc_instant_after_ist_midnight_belongs_to_new_ist_month(p18):
    utc_evening = datetime(2026, 12, 31, 19, 0, tzinfo=timezone.utc)   # 2027-01-01 00:30 IST
    assert _svc_create(p18, 1, now=utc_evening).login_id == "SL-202701-001"


def test_concurrent_service_creations_never_duplicate(p18):
    n = 32
    errors, results = [], []
    barrier = threading.Barrier(n)

    def work(i):
        try:
            barrier.wait(timeout=30)
            results.append(_svc_create(p18, i + 1).login_id)
        except Exception as exc:     # noqa: BLE001
            errors.append(repr(exc))

    with ThreadPoolExecutor(max_workers=n) as pool:
        list(pool.map(work, range(n)))
    assert not errors, errors
    assert len(results) == n and len(set(results)) == n
    period = results[0].split("-")[1]
    assert sorted(int(r.rsplit("-", 1)[1]) for r in results) == list(range(1, n + 1))   # contiguous, no gaps
    s = p18["Session"]()
    try:
        assert peek_counter(s, period) == n
    finally:
        s.close()


def test_concurrent_api_creations_never_duplicate(p18):
    n = 12
    barrier = threading.Barrier(n)
    codes, ids = [], []

    def work(i):
        barrier.wait(timeout=30)
        r = p18["client"].post(BASE, json=leader_payload(i + 1), headers=p18["admin"])
        codes.append(r.status_code)
        if r.status_code == 201:
            ids.append(r.json()["data"]["login_id"])

    with ThreadPoolExecutor(max_workers=n) as pool:
        list(pool.map(work, range(n)))
    assert codes.count(201) == n, codes
    assert len(set(ids)) == n


def test_unique_constraints_reject_duplicates_at_database_level(p18):
    p18["create"](1)
    s = p18["Session"]()
    try:
        a = s.query(LeaderAccount).one()
        u = s.query(User).filter(User.login_id == "LDR-P18").one()
        dup = dict(user_id=u.id, login_id=a.login_id, reference_id="SM-999999-900", id_period="999999", id_seq=900)
        for override in ({}, {"login_id": "SL-999999-900", "reference_id": a.reference_id},
                         {"login_id": "SL-999999-900", "id_period": a.id_period, "id_seq": a.id_seq}):
            s.add(LeaderAccount(**{**dup, **override}))
            with pytest.raises(IntegrityError):
                s.flush()
            s.rollback()
    finally:
        s.close()


def test_generated_ids_are_immutable_in_the_database(p18):
    p18["create"](1)
    with p18["engine"].begin() as c:
        for col, val in (("login_id", "'SL-000000-001'"), ("reference_id", "'SM-000000-001'"),
                         ("id_period", "'000000'"), ("id_seq", "99")):
            with pytest.raises(DBAPIError, match="immutable"):
                c.execute(text(f"UPDATE leader_accounts SET {col} = {val}"))
    with p18["engine"].begin() as c:   # other columns remain updatable
        c.execute(text("UPDATE leader_accounts SET city = 'Salem'"))


def test_accounts_and_counters_cannot_be_deleted_or_rewound(p18):
    p18["create"](1)
    with p18["engine"].begin() as c:
        with pytest.raises(DBAPIError, match="cannot be deleted"):
            c.execute(text("DELETE FROM leader_accounts"))
    with p18["engine"].begin() as c:
        with pytest.raises(DBAPIError, match="cannot be deleted"):
            c.execute(text("DELETE FROM leader_id_counters"))
    with p18["engine"].begin() as c:
        with pytest.raises(DBAPIError, match="only increase"):
            c.execute(text("UPDATE leader_id_counters SET last_value = 0"))
    with p18["engine"].begin() as c:   # the owning user row cannot be removed either (FK RESTRICT)
        with pytest.raises(DBAPIError):
            c.execute(text("DELETE FROM users WHERE login_id LIKE 'SL-%'"))


def test_ids_not_reused_after_suspension_rejection_or_failed_delete(p18):
    first = p18["create"](1)
    second = p18["create"](2)
    third = p18["create"](3)
    h = p18["admin"]
    c = p18["client"]
    assert c.post(f"{BASE}/{third['id']}/status", json={"status": "REJECTED", "reason": "Docs invalid"}, headers=h).status_code == 200
    d, _ = p18["make_active"](4)
    assert c.post(f"{BASE}/{d['id']}/suspend", json={"reason": "Audit hold"}, headers=h).status_code == 200
    with p18["engine"].begin() as conn:
        with pytest.raises(DBAPIError):
            conn.execute(text("DELETE FROM leader_accounts WHERE login_id = :l"), {"l": second["login_id"]})
    fresh = p18["create"](5)
    used = {first["login_id"], second["login_id"], third["login_id"], d["login_id"]}
    assert fresh["login_id"] not in used and fresh["login_id"].endswith("-005")


def test_failed_creation_does_not_burn_or_duplicate_a_number(p18):
    p18["create"](1)
    r = p18["client"].post(BASE, json=leader_payload(2, email="leader1@example.com"), headers=p18["admin"])
    assert r.status_code == 409
    ok = p18["create"](3)
    assert ok["login_id"].endswith("-002")        # rolled-back allocation is not issued, so no gap and no reuse of an issued ID


def test_number_widens_beyond_999_without_failing(p18):
    period = datetime.now(IST).strftime("%Y%m")
    with p18["engine"].begin() as c:
        c.execute(text("INSERT INTO leader_id_counters (period, last_value) VALUES (:p, 999)"), {"p": period})
    a = p18["create"](1)
    b = p18["create"](2)
    assert a["login_id"] == f"SL-{period}-1000" and b["login_id"] == f"SL-{period}-1001"
    assert LOGIN_RE.match(a["login_id"])


def test_allocator_requires_supported_dialect():
    class _Bind:
        class dialect:       # noqa: N801
            name = "mysql"

    class _Db:
        def get_bind(self):
            return _Bind()

    with pytest.raises(RuntimeError):
        allocate_leader_ids(_Db())


def test_demo_seed_creates_exactly_32_clearly_synthetic_leaders(p18, monkeypatch):
    monkeypatch.setattr(settings, "LEADER_DEMO_SEED_ENABLED", True)
    r = p18["client"].post(f"{BASE}/demo-seed", json={}, headers=p18["admin"])
    assert r.status_code == 201, r.text
    assert r.json()["data"]["count"] == 32
    rows = p18["client"].get(BASE, params={"page_size": 100, "sort": "login_id", "order": "asc"}, headers=p18["admin"]).json()["data"]
    assert len(rows) == 32
    assert [x["login_id"].rsplit("-", 1)[1] for x in rows] == [f"{i:03d}" for i in range(1, 33)]
    assert all(x["is_synthetic"] and x["full_name"].startswith("[SYNTHETIC DEMO]") for x in rows)
    assert all(x["email"].endswith("@synthetic.invalid") and x["business_name"].startswith("Synthetic Demo") for x in rows)
    by = {}
    for x in rows:
        by[x["status"]] = by.get(x["status"], 0) + 1
    assert by == {"DRAFT": 8, "PENDING_VERIFICATION": 8, "ACTIVE": 8, "SUSPENDED": 4, "REJECTED": 4}
    # idempotence guard: a second run is refused
    assert p18["client"].post(f"{BASE}/demo-seed", json={}, headers=p18["admin"]).status_code == 409
    # synthetic accounts can never be e-mailed or signed into
    pend = next(x for x in rows if x["status"] == "PENDING_VERIFICATION")
    assert p18["client"].post(f"{BASE}/{pend['id']}/resend-activation", headers=p18["admin"]).status_code in (409,)
    assert p18["login"](rows[16]["login_id"], "LEADER", "anything-at-all-1").status_code == 401


def test_demo_seed_is_refused_by_default_and_in_production(p18, monkeypatch):
    assert p18["client"].post(f"{BASE}/demo-seed", json={}, headers=p18["admin"]).status_code == 403
    monkeypatch.setattr(settings, "LEADER_DEMO_SEED_ENABLED", True)
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    assert p18["client"].post(f"{BASE}/demo-seed", json={}, headers=p18["admin"]).status_code == 403
    with pytest.raises(ValueError):
        from backend.app.core.config import Settings
        Settings(ENVIRONMENT="production", DEBUG=False, REFRESH_COOKIE_SECURE=True,
                 SECRET_KEY="x" * 40, LEADER_DEMO_SEED_ENABLED=True)
