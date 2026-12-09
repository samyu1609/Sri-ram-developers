"""Database-level guards for the Phase 20 customer reassignment ledger (plain SQL strings, no app imports).

``customer_reassignments`` is append-only: a row can never be UPDATEd or DELETEd, by the application or by
anyone with ordinary DML rights. Shared by the model (``create_all``) and the Alembic migration.

SQLite statements are exercised by the test-suite. The PostgreSQL statements are written to the same
behaviour but are NOT executed by the automated tests (no PostgreSQL server in the build environment).
A table OWNER or superuser can still drop the trigger; restrict that role in production.
"""

SQLITE = [
    """CREATE TRIGGER IF NOT EXISTS trg_customer_reassignments_no_update
BEFORE UPDATE ON customer_reassignments
BEGIN SELECT RAISE(ABORT, 'customer reassignment ledger is append-only'); END""",
    """CREATE TRIGGER IF NOT EXISTS trg_customer_reassignments_no_delete
BEFORE DELETE ON customer_reassignments
BEGIN SELECT RAISE(ABORT, 'customer reassignment ledger is append-only'); END""",
]

SQLITE_DROP = [
    "DROP TRIGGER IF EXISTS trg_customer_reassignments_no_update",
    "DROP TRIGGER IF EXISTS trg_customer_reassignments_no_delete",
]

POSTGRESQL = [
    """CREATE OR REPLACE FUNCTION customer_reassignments_guard() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'customer reassignment ledger is append-only';
END; $$ LANGUAGE plpgsql""",
    """CREATE TRIGGER trg_customer_reassignments_guard BEFORE UPDATE OR DELETE ON customer_reassignments
FOR EACH ROW EXECUTE FUNCTION customer_reassignments_guard()""",
]

POSTGRESQL_DROP = [
    "DROP TRIGGER IF EXISTS trg_customer_reassignments_guard ON customer_reassignments",
    "DROP FUNCTION IF EXISTS customer_reassignments_guard()",
]
