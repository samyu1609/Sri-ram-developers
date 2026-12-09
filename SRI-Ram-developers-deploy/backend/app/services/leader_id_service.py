"""Concurrency-safe Leader Login ID / Reference ID allocation.

Format:  Login ID  SL-YYYYMM-NNN     Reference ID  SM-YYYYMM-NNN   (both share one NNN)

* YYYYMM comes from the SERVER clock in ``settings.LEADER_ID_TIMEZONE`` (never from the client).
* NNN is the next value of a per-month counter row, taken with a single atomic
  ``INSERT .. ON CONFLICT DO UPDATE .. RETURNING`` statement inside the caller's transaction.
  The row lock it takes is held until the caller commits, so two simultaneous requests are
  serialised and can never obtain the same value. Unique constraints on the account table are
  the second line of defence.
* The counter only ever increases (DB trigger) and account rows cannot be deleted (DB trigger),
  so an issued ID is never handed out again, whatever happens to the account later.
* If the caller's transaction rolls back, the counter increment rolls back with it. That ID was
  never committed or shown to anyone, so reuse in that case is intentional (no gaps).
* Past 999 in one month the number simply widens (SL-202612-1000); it never wraps or fails.
"""
from dataclasses import dataclass
from datetime import datetime
from typing import Optional
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.leader_account import LeaderIdCounter

LOGIN_PREFIX = "SL"
REFERENCE_PREFIX = "SM"


@dataclass(frozen=True)
class LeaderIds:
    period: str
    seq: int
    login_id: str
    reference_id: str


def server_now() -> datetime:
    return datetime.now(ZoneInfo(settings.LEADER_ID_TIMEZONE))


def format_ids(period: str, seq: int) -> LeaderIds:
    n = f"{seq:03d}"
    return LeaderIds(period, seq, f"{LOGIN_PREFIX}-{period}-{n}", f"{REFERENCE_PREFIX}-{period}-{n}")


def _period_for(now: Optional[datetime]) -> str:
    tz = ZoneInfo(settings.LEADER_ID_TIMEZONE)
    if now is None:
        now = datetime.now(tz)
    elif now.tzinfo is None:
        now = now.replace(tzinfo=tz)       # naive test clocks are read as business-calendar time
    else:
        now = now.astimezone(tz)
    return f"{now.year:04d}{now.month:02d}"


def allocate_leader_ids(db: Session, *, now: Optional[datetime] = None) -> LeaderIds:
    """Reserve the next ID pair. Call as late as possible in the transaction, then commit."""
    dialect = db.get_bind().dialect.name
    if dialect == "postgresql":
        from sqlalchemy.dialects.postgresql import insert
    elif dialect == "sqlite":
        from sqlalchemy.dialects.sqlite import insert
    else:
        raise RuntimeError(f"No concurrency-safe Leader ID allocator for dialect '{dialect}'")
    period = _period_for(now)
    stmt = insert(LeaderIdCounter).values(period=period, last_value=1)
    stmt = stmt.on_conflict_do_update(
        index_elements=[LeaderIdCounter.period],
        set_={"last_value": LeaderIdCounter.last_value + 1},
    ).returning(LeaderIdCounter.last_value)
    seq = int(db.execute(stmt).scalar_one())
    return format_ids(period, seq)


def peek_counter(db: Session, period: str) -> int:
    """Read-only helper for tests and diagnostics."""
    row = db.execute(select(LeaderIdCounter.last_value).where(LeaderIdCounter.period == period)).scalar()
    return int(row or 0)
