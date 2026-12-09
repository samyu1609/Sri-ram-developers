"""Phase 26 - 32 Leaders x 128 Members load check (not part of the pytest suite).

Seeds an empty SQLite file with 32 ACTIVE Leaders and 128 approved Members each (4,096 registrations), then times the
Leader tree and customer-list queries. Point DATABASE_URL at a PostgreSQL staging DB to repeat on the real engine.

    PYTHONPATH=. python backend/scripts/load_test_tree.py --db sqlite:///load_test.db
"""
import argparse
import statistics
import time
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.core.database import Base
from backend.app.models import LeaderAccount, LeaderInvitation, MemberRegistration, User  # noqa: F401
from backend.app.services import leader_insights_service as ins
from backend.app.services import leader_stage_service as stage


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", default="sqlite:///load_test.db")
    ap.add_argument("--leaders", type=int, default=32)
    ap.add_argument("--members", type=int, default=128)
    args = ap.parse_args()
    engine = create_engine(args.db)
    Base.metadata.create_all(engine)
    S = sessionmaker(bind=engine)()
    now = datetime.now(timezone.utc)
    t0 = time.perf_counter()
    leaders = []
    for i in range(args.leaders):
        u = User(email=f"load-leader-{i}@example.invalid", phone=f"{i:010d}", full_name=f"Load Leader {i}",
                 hashed_password="x", is_active=True, is_verified=True, login_id=f"SL-209901-{i:03d}")
        S.add(u); S.flush()
        a = LeaderAccount(user_id=u.id, login_id=u.login_id, reference_id=f"SM-209901-{i:03d}", id_period="209901", id_seq=i + 1,
                          status="ACTIVE", kyc_status="VERIFIED", is_synthetic=True, version=1, order_no=i + 1)
        S.add(a); S.flush()
        inv = LeaderInvitation(leader_account_id=a.id, token_hash=uuid.uuid4().hex * 2, expires_at=now + timedelta(days=30))
        S.add(inv); S.flush()
        # complete binary tree: slot k's parent is slot k // 2 (1-based); level = floor(log2(k))
        regs = []
        for k in range(1, args.members + 1):
            lvl = k.bit_length()
            parent = regs[k // 2 - 1].id if k > 1 else None
            r = MemberRegistration(leader_account_id=a.id, invitation_id=inv.id, access_token_hash=uuid.uuid4().hex * 2,
                                   status="APPROVED", full_name=f"M{i}-{k}", mobile=f"+91{i:03d}{k:06d}", email=f"m{i}-{k}@example.invalid",
                                   city="Erode", state="Tamil Nadu", mobile_verified_at=now, email_verified_at=now, consent_accepted_at=now,
                                   member_login_id=f"MB-209901-{i:03d}{k:04d}", tree_level=lvl, parent_registration_id=parent,
                                   placement_side=None if k == 1 else ("LEFT" if k % 2 == 0 else "RIGHT"), version=1)
            S.add(r); S.flush(); regs.append(r)
        leaders.append(a)
    S.commit()
    print(f"seeded {args.leaders} leaders x {args.members} members in {time.perf_counter() - t0:.1f}s")

    timings = []
    for a in leaders:
        t = time.perf_counter()
        stage.evaluate(S, a)
        ins.insights(S, a)
        timings.append((time.perf_counter() - t) * 1000)
    print(f"stage+insights per Leader: median {statistics.median(timings):.0f} ms, p95 {sorted(timings)[int(len(timings) * .95) - 1]:.0f} ms, max {max(timings):.0f} ms")


if __name__ == "__main__":
    main()
