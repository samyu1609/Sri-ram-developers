"""Phase 17 migration safety: additive, preserves accounts/hashes, backfills login_id, repeatable, reversible."""
import importlib.util
import uuid
from pathlib import Path

import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations

MIGRATION = Path(__file__).resolve().parents[1] / "alembic" / "versions" / "f0a1b2c3d4e5_phase17_auth_portals.py"


def _load():
    spec = importlib.util.spec_from_file_location("phase17_auth_migration", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _run(conn, fn):
    with Operations.context(MigrationContext.configure(conn)):
        fn()


def _pre_phase17_schema(conn):
    """Minimal slice of the existing schema that the migration touches or reads."""
    for ddl in (
        "CREATE TABLE users (id CHAR(32) PRIMARY KEY, email VARCHAR(255) NOT NULL UNIQUE, phone VARCHAR(20), "
        "hashed_password VARCHAR(255) NOT NULL, full_name VARCHAR(150) NOT NULL, is_active BOOLEAN NOT NULL, "
        "is_verified BOOLEAN NOT NULL)",
        "CREATE TABLE channel_partners (id CHAR(32) PRIMARY KEY, user_id CHAR(32), partner_code VARCHAR(50))",
        "CREATE TABLE buyer_profiles (id CHAR(32) PRIMARY KEY, user_id CHAR(32), buyer_code VARCHAR(50))",
        "CREATE TABLE employees (id CHAR(32) PRIMARY KEY, user_id CHAR(32), employee_id_code VARCHAR(50))",
    ):
        conn.execute(sa.text(ddl))


def _user(conn, email, hashed="$argon2id$existing-hash"):
    uid = uuid.uuid4().hex
    conn.execute(sa.text("INSERT INTO users (id,email,hashed_password,full_name,is_active,is_verified) "
                         "VALUES (:i,:e,:h,'Existing',1,1)"), {"i": uid, "e": email, "h": hashed})
    return uid


def test_upgrade_preserves_accounts_backfills_login_ids_and_is_repeatable():
    import sqlalchemy
    engine = sqlalchemy.create_engine("sqlite://")
    mig = _load()
    with engine.begin() as conn:
        _pre_phase17_schema(conn)
        leader, member, staff, clash, plain = (_user(conn, f"{n}@example.invalid") for n in ("l", "m", "s", "c", "p"))
        conn.execute(sa.text("INSERT INTO channel_partners VALUES (:i,:u,'src-ldr-0001')"), {"i": uuid.uuid4().hex, "u": leader})
        conn.execute(sa.text("INSERT INTO buyer_profiles VALUES (:i,:u,'SRC-MEM-0001')"), {"i": uuid.uuid4().hex, "u": member})
        conn.execute(sa.text("INSERT INTO employees VALUES (:i,:u,'EMP-0001')"), {"i": uuid.uuid4().hex, "u": staff})
        # `clash` reuses the leader's code through another table -> must be skipped, not duplicated
        conn.execute(sa.text("INSERT INTO employees VALUES (:i,:u,'SRC-LDR-0001')"), {"i": uuid.uuid4().hex, "u": clash})

        _run(conn, mig.upgrade)
        ids = dict(conn.execute(sa.text("SELECT id, login_id FROM users")).fetchall())
        assert ids[leader] == "SRC-LDR-0001" and ids[member] == "SRC-MEM-0001" and ids[staff] == "EMP-0001"
        assert ids[clash] is None and ids[plain] is None
        # accounts and password hashes untouched
        assert conn.execute(sa.text("SELECT COUNT(*) FROM users")).scalar() == 5
        assert conn.execute(sa.text("SELECT COUNT(*) FROM users WHERE hashed_password='$argon2id$existing-hash'")).scalar() == 5
        for table in ("auth_refresh_tokens", "auth_revoked_tokens", "auth_login_attempts"):
            assert conn.execute(sa.text(f"SELECT COUNT(*) FROM {table}")).scalar() == 0

        # running again must not fail or change anything
        _run(conn, mig.upgrade)
        assert dict(conn.execute(sa.text("SELECT id, login_id FROM users")).fetchall()) == ids


def test_downgrade_removes_only_phase17_objects():
    import sqlalchemy
    engine = sqlalchemy.create_engine("sqlite://")
    mig = _load()
    with engine.begin() as conn:
        _pre_phase17_schema(conn)
        keep = _user(conn, "keep@example.invalid")
        _run(conn, mig.upgrade)
        _run(conn, mig.downgrade)
        insp = sa.inspect(conn)
        assert not {"auth_refresh_tokens", "auth_revoked_tokens", "auth_login_attempts"} & set(insp.get_table_names())
        cols = {c["name"] for c in insp.get_columns("users")}
        assert not {"login_id", "last_login_at", "password_changed_at", "tokens_valid_after"} & cols
        assert conn.execute(sa.text("SELECT email FROM users WHERE id=:i"), {"i": keep}).scalar() == "keep@example.invalid"
