"""Phase 27 part 3 - a Member's OWN downline (read only).

``GET /api/v1/member/downline`` answers: "who is under me, and are they paying?"

Scope (enforced here, not in the UI)
  * the caller's own APPROVED registration is found from the login token; no id from the client is ever used
  * only registrations that are DESCENDANTS of that registration are returned - never the upline, never a sibling,
    never another branch of the Leader's tree, never another Leader's tree
  * a downline member is described by Member ID, name, level, side and a payment STATUS only. No amounts, no mobile,
    no e-mail, no booking or receipt data, no registration id: a Member must not see another Member's money or contact data

Payment status of a downline member (derived from the same health rule the Leader sees, ``classify_health``)
  PAYING       has a live booking and no overdue instalment (ON_TRACK, or fully paid)
  OVERDUE      at least one instalment is past its due date and still unpaid
  NOT_STARTED  no live booking yet (including: has not activated a login yet)
"""
from __future__ import annotations

from collections import defaultdict
from typing import Dict, List

from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import NotFoundException
from backend.app.models.auth import User
from backend.app.models.member_onboarding import MemberRegistration
from backend.app.services import leader_team_service as lts

MAX_TREE_LEVEL = 7                                   # ck_member_registrations_tree_level
STATUS_VALUES = ("PAYING", "OVERDUE", "NOT_STARTED")
_STATUS_OF_HEALTH = {"NO_BOOKING": "NOT_STARTED", "OVERDUE": "OVERDUE", "ON_TRACK": "PAYING", "COMPLETED": "PAYING"}
_SIDE_ORDER = lambda r: (r.placement_side != "LEFT", str(r.created_at), str(r.id))  # noqa: E731


def payment_status_of(health: str) -> str:
    return _STATUS_OF_HEALTH[health]


def _own_registration(db: Session, user: User) -> MemberRegistration:
    reg = (db.query(MemberRegistration)
           .filter(MemberRegistration.user_id == user.id, MemberRegistration.status == "APPROVED").first())
    if reg is None:
        raise NotFoundException("Your team is not available yet")
    return reg


def _node(row: MemberRegistration, base_level: int, kids: Dict[str, List[MemberRegistration]], status: Dict[str, str]) -> dict:
    children = [_node(c, base_level, kids, status) for c in kids.get(str(row.id), [])]
    return {"member_login_id": row.member_login_id, "full_name": row.full_name, "level": row.tree_level - base_level,
            "side": row.placement_side, "payment_status": status[str(row.id)],
            "descendants": sum(1 + c["descendants"] for c in children), "children": children}


def downline(db: Session, user: User) -> dict:
    me = _own_registration(db, user)
    # Everyone in the same Leader's tree, then keep ONLY the subtree under ``me`` (the walk starts at me, so
    # nothing outside it can be reached even if the parent links were wrong).
    rows = (db.query(MemberRegistration)
            .filter(MemberRegistration.leader_account_id == me.leader_account_id, MemberRegistration.status == "APPROVED",
                    MemberRegistration.tree_level > me.tree_level)
            .order_by(MemberRegistration.tree_level, MemberRegistration.created_at, MemberRegistration.id).all())
    kids_all: Dict[str, List[MemberRegistration]] = defaultdict(list)
    for r in rows:
        if r.parent_registration_id:
            kids_all[str(r.parent_registration_id)].append(r)
    for v in kids_all.values():
        v.sort(key=_SIDE_ORDER)

    mine: List[MemberRegistration] = []
    stack = [str(me.id)]
    while stack:
        for c in kids_all.get(stack.pop(), []):
            mine.append(c)
            stack.append(str(c.id))
    kids = kids_all                                  # _node() only ever walks down from ``me``

    money = lts.member_money(db, [r.user_id for r in mine])
    status = {str(r.id): payment_status_of(money[str(r.user_id)]["health"] if r.user_id and str(r.user_id) in money else "NO_BOOKING")
              for r in mine}

    base = me.tree_level
    max_rel = MAX_TREE_LEVEL - base
    by_level = []
    for d in range(1, max_rel + 1):
        at = [r for r in mine if r.tree_level - base == d]
        by_level.append({"level": d, "members": len(at), "capacity": 2 ** d,
                         **{s.lower(): sum(1 for r in at if status[str(r.id)] == s) for s in STATUS_VALUES}})
    counts = {s.lower(): sum(1 for r in mine if status[str(r.id)] == s) for s in STATUS_VALUES}
    return {
        "scope": "MEMBER_DOWNLINE",
        "me": {"member_login_id": me.member_login_id, "full_name": me.full_name, "level": me.tree_level, "side": me.placement_side},
        "total": len(mine), "max_depth": max_rel, "deepest_filled": max((r.tree_level - base for r in mine), default=0),
        "capacity": 2 ** (max_rel + 1) - 2 if max_rel > 0 else 0,
        "counts": counts, "by_level": by_level,
        "children": [_node(c, base, kids, status) for c in kids.get(str(me.id), [])],
    }
