"""Create 32 SYNTHETIC demo Leaders in a brand-new, isolated local QA database.

    PHASE18_QA_DB=/abs/path/backend/qa/phase18.sqlite3 python backend/scripts/seed_phase18_demo_leaders.py

Refuses: a relative path, a path outside backend/qa, an existing file, or any ENVIRONMENT other
than development/test. Never reads the configured live DATABASE_URL. Demo Leaders have no usable
password and a non-routable e-mail (*.invalid), so they can neither sign in nor receive mail.
"""
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

db_path = Path(os.environ.get("PHASE18_QA_DB", ""))
if not db_path.is_absolute() or db_path.suffix != ".sqlite3" or "backend/qa" not in db_path.as_posix():
    raise SystemExit("Set PHASE18_QA_DB to an absolute .sqlite3 path under backend/qa.")
if db_path.exists():
    raise SystemExit(f"Refusing to use an existing database file: {db_path}")
db_path.parent.mkdir(parents=True, exist_ok=True)
os.environ.update({"DATABASE_URL": f"sqlite:///{db_path.as_posix()}", "ENVIRONMENT": "test", "LEADER_DEMO_SEED_ENABLED": "true"})

from backend.app.core.database import Base, SessionLocal, engine  # noqa: E402
from backend.app.models import *  # noqa: F401,F403,E402
from backend.app.services.leader_service import create_demo_leaders  # noqa: E402
from backend.scripts.seed_initial_roles import seed_roles_and_permissions  # noqa: E402

Base.metadata.create_all(bind=engine)
db = SessionLocal()
try:
    seed_roles_and_permissions(db)
    rows = create_demo_leaders(db, None, 32)
    print(f"Created {len(rows)} synthetic demo Leaders: {rows[0].login_id} .. {rows[-1].login_id}")
finally:
    db.close()
