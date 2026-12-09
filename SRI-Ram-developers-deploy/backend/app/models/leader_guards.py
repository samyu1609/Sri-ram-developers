"""Database-level guards for Phase 18 Leader accounts (plain SQL strings, no app imports).

Shared by the model (``create_all`` in tests/QA) and the Alembic migration, so both create
exactly the same protection:

* a Leader account row can never be DELETEd (IDs are therefore never recycled);
* ``login_id`` / ``reference_id`` / ``id_period`` / ``id_seq`` / ``user_id`` can never change;
* the monthly counter can never go backwards and can never be deleted.

SQLite statements are exercised by the test-suite. The PostgreSQL statements are written to
the same behaviour but are NOT executed by the automated tests (no PostgreSQL server in the
build environment) - run docs/rework/PHASE_18_ID_GENERATION_TESTS.md section 6 on staging.
"""

SQLITE = [
    """CREATE TRIGGER IF NOT EXISTS trg_leader_accounts_no_delete
BEFORE DELETE ON leader_accounts
BEGIN SELECT RAISE(ABORT, 'leader accounts cannot be deleted'); END""",
    """CREATE TRIGGER IF NOT EXISTS trg_leader_accounts_ids_immutable
BEFORE UPDATE ON leader_accounts
WHEN OLD.login_id IS NOT NEW.login_id OR OLD.reference_id IS NOT NEW.reference_id
  OR OLD.id_period IS NOT NEW.id_period OR OLD.id_seq IS NOT NEW.id_seq OR OLD.user_id IS NOT NEW.user_id
BEGIN SELECT RAISE(ABORT, 'generated leader identifiers are immutable'); END""",
    """CREATE TRIGGER IF NOT EXISTS trg_leader_counter_no_delete
BEFORE DELETE ON leader_id_counters
BEGIN SELECT RAISE(ABORT, 'leader id counters cannot be deleted'); END""",
    """CREATE TRIGGER IF NOT EXISTS trg_leader_counter_monotonic
BEFORE UPDATE ON leader_id_counters
WHEN NEW.last_value < OLD.last_value OR NEW.period IS NOT OLD.period
BEGIN SELECT RAISE(ABORT, 'leader id counter must only increase'); END""",
]

SQLITE_DROP = [
    "DROP TRIGGER IF EXISTS trg_leader_accounts_no_delete",
    "DROP TRIGGER IF EXISTS trg_leader_accounts_ids_immutable",
    "DROP TRIGGER IF EXISTS trg_leader_counter_no_delete",
    "DROP TRIGGER IF EXISTS trg_leader_counter_monotonic",
]

POSTGRESQL = [
    """CREATE OR REPLACE FUNCTION leader_accounts_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'leader accounts cannot be deleted';
  END IF;
  IF NEW.login_id IS DISTINCT FROM OLD.login_id OR NEW.reference_id IS DISTINCT FROM OLD.reference_id
     OR NEW.id_period IS DISTINCT FROM OLD.id_period OR NEW.id_seq IS DISTINCT FROM OLD.id_seq
     OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'generated leader identifiers are immutable';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql""",
    """CREATE TRIGGER trg_leader_accounts_guard BEFORE UPDATE OR DELETE ON leader_accounts
FOR EACH ROW EXECUTE FUNCTION leader_accounts_guard()""",
    """CREATE OR REPLACE FUNCTION leader_counter_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'leader id counters cannot be deleted';
  END IF;
  IF NEW.last_value < OLD.last_value OR NEW.period IS DISTINCT FROM OLD.period THEN
    RAISE EXCEPTION 'leader id counter must only increase';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql""",
    """CREATE TRIGGER trg_leader_counter_guard BEFORE UPDATE OR DELETE ON leader_id_counters
FOR EACH ROW EXECUTE FUNCTION leader_counter_guard()""",
]

POSTGRESQL_DROP = [
    "DROP TRIGGER IF EXISTS trg_leader_counter_guard ON leader_id_counters",
    "DROP FUNCTION IF EXISTS leader_counter_guard()",
    "DROP TRIGGER IF EXISTS trg_leader_accounts_guard ON leader_accounts",
    "DROP FUNCTION IF EXISTS leader_accounts_guard()",
]
