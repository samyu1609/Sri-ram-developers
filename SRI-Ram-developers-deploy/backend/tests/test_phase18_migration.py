"""Phase 18 migration: additive, installs ID guards, reversible."""
import importlib.util
from pathlib import Path

import pytest
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations

MIG = Path(__file__).resolve().parents[1] / "alembic" / "versions" / "a1b2c3d4e5f6_phase18_leader_management.py"


def _load():
    spec = importlib.util.spec_from_file_location("p18_mig", MIG)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def _run(conn, fn):
    with Operations.context(MigrationContext.configure(conn)):
        fn()


def test_upgrade_is_additive_guarded_and_reversible():
    mig = _load()
    assert mig.down_revision == "f0a1b2c3d4e5"
    eng = sa.create_engine("sqlite://")
    with eng.begin() as c:
        c.execute(sa.text("PRAGMA foreign_keys=ON"))
        c.execute(sa.text("CREATE TABLE users (id CHAR(32) PRIMARY KEY, email TEXT)"))
        c.execute(sa.text("INSERT INTO users VALUES ('u1','keep@example.com')"))
        _run(c, mig.upgrade)
        tables = set(sa.inspect(c).get_table_names())
        assert {"leader_accounts", "leader_id_counters"} <= tables
        assert c.execute(sa.text("SELECT email FROM users")).scalar() == "keep@example.com"   # nothing touched
        c.execute(sa.text("INSERT INTO leader_id_counters VALUES ('202612', 1)"))
        c.execute(sa.text("INSERT INTO leader_accounts (id,user_id,login_id,reference_id,id_period,id_seq) "
                          "VALUES ('a1','u1','SL-202612-001','SM-202612-001','202612',1)"))
        with pytest.raises(sa.exc.DBAPIError, match="immutable"):
            c.execute(sa.text("UPDATE leader_accounts SET login_id='SL-202612-002'"))
        with pytest.raises(sa.exc.DBAPIError, match="cannot be deleted"):
            c.execute(sa.text("DELETE FROM leader_accounts"))
        with pytest.raises(sa.exc.IntegrityError):    # status check constraint
            c.execute(sa.text("INSERT INTO leader_accounts (id,user_id,login_id,reference_id,id_period,id_seq,status) "
                              "VALUES ('a2','u1','SL-202612-009','SM-202612-009','202612',9,'BOGUS')"))
    # downgrade on a fresh upgrade
    eng2 = sa.create_engine("sqlite://")
    with eng2.begin() as c:
        c.execute(sa.text("CREATE TABLE users (id CHAR(32) PRIMARY KEY)"))
        _run(c, mig.upgrade)
        _run(c, mig.downgrade)
        assert not ({"leader_accounts", "leader_id_counters"} & set(sa.inspect(c).get_table_names()))
        assert c.execute(sa.text("SELECT count(*) FROM sqlite_master WHERE type='trigger'")).scalar() == 0
