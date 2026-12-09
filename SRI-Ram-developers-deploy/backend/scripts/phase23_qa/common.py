"""Phase 23 QA harness - shared safety guard and result recorder.

QA ONLY. This module refuses to run against anything except a local SQLite file that lives under
``backend/qa/phase23/``. It never reads DATABASE_URL from the environment or from a .env file: it overwrites it.
"""
from __future__ import annotations

import json
import os
import sqlite3
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import List

ROOT = Path(__file__).resolve().parents[3]
QA_DIR = ROOT / "backend" / "qa" / "phase23"
RESULTS_DIR = QA_DIR / "results"
OUTBOX = QA_DIR / "outbox"
MARKER = "QA_ONLY"
QA_EMAIL_DOMAIN = "qa-only.example.com"
STATUSES = ("PASS", "FAIL", "BLOCKED", "NOT TESTED")

if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def scenario_paths(scenario: str):
    if scenario not in ("full", "small"):
        raise SystemExit("scenario must be 'full' (32 x 128) or 'small' (32 x 4 = 128 members)")
    return (QA_DIR / f"phase23_{scenario}.sqlite3", QA_DIR / f"QA_CREDENTIALS_{scenario}.csv")


def bind_qa_db(db_path: Path, *, must_exist: bool) -> Path:
    """Point the application at the isolated QA database BEFORE any backend.app import. Fails closed."""
    db_path = Path(db_path).resolve()
    if QA_DIR.resolve() not in db_path.parents or db_path.suffix != ".sqlite3":
        raise SystemExit(f"REFUSED: QA database must be a .sqlite3 file under {QA_DIR}")
    if must_exist and not db_path.is_file():
        raise SystemExit(f"REFUSED: {db_path} does not exist; run seed.py first")
    if not must_exist and db_path.exists():
        raise SystemExit(f"REFUSED: {db_path} already exists; QA seeding never reuses or overwrites a database")
    if must_exist:
        con = sqlite3.connect(db_path)
        try:
            row = con.execute("SELECT marker FROM qa_only_marker").fetchone()
        except sqlite3.Error:
            row = None
        finally:
            con.close()
        if not row or row[0] != MARKER:
            raise SystemExit("REFUSED: database has no QA_ONLY marker row")
    QA_DIR.mkdir(parents=True, exist_ok=True)
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    (OUTBOX / "otp").mkdir(parents=True, exist_ok=True)
    os.environ["DATABASE_URL"] = f"sqlite:///{db_path.as_posix()}"
    os.environ["ENVIRONMENT"] = "test"
    os.environ["OTP_LOCAL_DEV_OUTBOX_DIR"] = str((OUTBOX / "otp").as_posix())
    for k in ("SMS_PROVIDER", "EMAIL_VERIFICATION_PROVIDER"):
        os.environ.pop(k, None)
    return db_path


@dataclass
class Item:
    id: str
    title: str
    status: str
    evidence: str = ""


@dataclass
class Recorder:
    suite: str
    items: List[Item] = field(default_factory=list)
    meta: dict = field(default_factory=dict)

    def add(self, id: str, title: str, status: str, evidence: str = "") -> None:
        assert status in STATUSES, status
        self.items.append(Item(id, title, status, evidence))
        print(f"[{status:<10}] {id} {title} :: {evidence[:160]}")

    def check(self, id: str, title: str, cond: bool, evidence: str = "") -> bool:
        self.add(id, title, "PASS" if cond else "FAIL", evidence)
        return bool(cond)

    def save(self, name: str) -> Path:
        RESULTS_DIR.mkdir(parents=True, exist_ok=True)
        p = RESULTS_DIR / f"{name}.json"
        p.write_text(json.dumps({"suite": self.suite, "meta": self.meta, "generated_at_epoch": int(time.time()),
                                 "items": [i.__dict__ for i in self.items]}, indent=2), encoding="utf-8")
        return p

    def counts(self) -> dict:
        out = {s: 0 for s in STATUSES}
        for i in self.items:
            out[i.status] += 1
        return out
