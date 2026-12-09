"""Database-level guards for the Phase 21 finance ledger (plain SQL strings, no app imports).

* ``financial_transactions``  - append-only: a row can never be UPDATEd or DELETEd.
* ``payment_refund_requests`` - never deletable; once decided (status <> PENDING) it can never change again,
  and the facts of the request (payment, amount, reason, requester) can never change at all.

Shared by the models (``create_all``) and the Alembic migration. The SQLite statements are exercised by the
tests. The PostgreSQL statements are written to the same behaviour but are NOT executed by the automated tests
(no PostgreSQL server in the build environment). A table OWNER or superuser can still drop a trigger;
restrict that role in production.
"""

LEDGER_SQLITE = [
    """CREATE TRIGGER IF NOT EXISTS trg_financial_transactions_no_update
BEFORE UPDATE ON financial_transactions
BEGIN SELECT RAISE(ABORT, 'financial ledger is append-only'); END""",
    """CREATE TRIGGER IF NOT EXISTS trg_financial_transactions_no_delete
BEFORE DELETE ON financial_transactions
BEGIN SELECT RAISE(ABORT, 'financial ledger is append-only'); END""",
]
LEDGER_SQLITE_DROP = [
    "DROP TRIGGER IF EXISTS trg_financial_transactions_no_update",
    "DROP TRIGGER IF EXISTS trg_financial_transactions_no_delete",
]
LEDGER_POSTGRESQL = [
    """CREATE OR REPLACE FUNCTION financial_transactions_guard() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'financial ledger is append-only';
END; $$ LANGUAGE plpgsql""",
    """CREATE TRIGGER trg_financial_transactions_guard BEFORE UPDATE OR DELETE ON financial_transactions
FOR EACH ROW EXECUTE FUNCTION financial_transactions_guard()""",
]
LEDGER_POSTGRESQL_DROP = [
    "DROP TRIGGER IF EXISTS trg_financial_transactions_guard ON financial_transactions",
    "DROP FUNCTION IF EXISTS financial_transactions_guard()",
]

REFUND_SQLITE = [
    """CREATE TRIGGER IF NOT EXISTS trg_refund_requests_no_delete
BEFORE DELETE ON payment_refund_requests
BEGIN SELECT RAISE(ABORT, 'refund requests cannot be deleted'); END""",
    """CREATE TRIGGER IF NOT EXISTS trg_refund_requests_frozen
BEFORE UPDATE ON payment_refund_requests
WHEN OLD.status <> 'PENDING'
BEGIN SELECT RAISE(ABORT, 'a decided refund request cannot be changed'); END""",
    """CREATE TRIGGER IF NOT EXISTS trg_refund_requests_facts
BEFORE UPDATE ON payment_refund_requests
WHEN NEW.payment_id <> OLD.payment_id OR NEW.booking_id <> OLD.booking_id OR NEW.amount <> OLD.amount
  OR NEW.reason <> OLD.reason OR NEW.requested_by <> OLD.requested_by
BEGIN SELECT RAISE(ABORT, 'the facts of a refund request cannot be changed'); END""",
]
REFUND_SQLITE_DROP = [
    "DROP TRIGGER IF EXISTS trg_refund_requests_no_delete",
    "DROP TRIGGER IF EXISTS trg_refund_requests_frozen",
    "DROP TRIGGER IF EXISTS trg_refund_requests_facts",
]
REFUND_POSTGRESQL = [
    """CREATE OR REPLACE FUNCTION payment_refund_requests_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'refund requests cannot be deleted';
  END IF;
  IF OLD.status <> 'PENDING' THEN
    RAISE EXCEPTION 'a decided refund request cannot be changed';
  END IF;
  IF NEW.payment_id <> OLD.payment_id OR NEW.booking_id <> OLD.booking_id OR NEW.amount <> OLD.amount
     OR NEW.reason <> OLD.reason OR NEW.requested_by <> OLD.requested_by THEN
    RAISE EXCEPTION 'the facts of a refund request cannot be changed';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql""",
    """CREATE TRIGGER trg_payment_refund_requests_guard BEFORE UPDATE OR DELETE ON payment_refund_requests
FOR EACH ROW EXECUTE FUNCTION payment_refund_requests_guard()""",
]
REFUND_POSTGRESQL_DROP = [
    "DROP TRIGGER IF EXISTS trg_payment_refund_requests_guard ON payment_refund_requests",
    "DROP FUNCTION IF EXISTS payment_refund_requests_guard()",
]


# ------------------------------------------------------------------ Phase 21 part 2: receipt-after-verification
# ``payments.receipt_number`` may exist ONLY on a VERIFIED (or later REFUNDED) payment, and once issued it can
# never change. The application also enforces this; the triggers are the backstop.
RECEIPT_SQLITE = [
    """CREATE TRIGGER IF NOT EXISTS trg_payments_receipt_insert
BEFORE INSERT ON payments
WHEN NEW.receipt_number IS NOT NULL AND NEW.status NOT IN ('VERIFIED','REFUNDED')
BEGIN SELECT RAISE(ABORT, 'a receipt number can only exist on a verified payment'); END""",
    """CREATE TRIGGER IF NOT EXISTS trg_payments_receipt_update
BEFORE UPDATE ON payments
WHEN NEW.receipt_number IS NOT NULL AND NEW.status NOT IN ('VERIFIED','REFUNDED')
BEGIN SELECT RAISE(ABORT, 'a receipt number can only exist on a verified payment'); END""",
    """CREATE TRIGGER IF NOT EXISTS trg_payments_receipt_frozen
BEFORE UPDATE ON payments
WHEN OLD.receipt_number IS NOT NULL AND NEW.receipt_number IS NOT OLD.receipt_number
BEGIN SELECT RAISE(ABORT, 'a receipt number cannot be changed once issued'); END""",
]
RECEIPT_SQLITE_DROP = [
    "DROP TRIGGER IF EXISTS trg_payments_receipt_insert",
    "DROP TRIGGER IF EXISTS trg_payments_receipt_update",
    "DROP TRIGGER IF EXISTS trg_payments_receipt_frozen",
]
RECEIPT_POSTGRESQL = [
    """CREATE OR REPLACE FUNCTION payments_receipt_guard() RETURNS trigger AS $$
BEGIN
  IF NEW.receipt_number IS NOT NULL AND NEW.status NOT IN ('VERIFIED','REFUNDED') THEN
    RAISE EXCEPTION 'a receipt number can only exist on a verified payment';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.receipt_number IS NOT NULL
     AND NEW.receipt_number IS DISTINCT FROM OLD.receipt_number THEN
    RAISE EXCEPTION 'a receipt number cannot be changed once issued';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql""",
    """CREATE TRIGGER trg_payments_receipt_guard BEFORE INSERT OR UPDATE ON payments
FOR EACH ROW EXECUTE FUNCTION payments_receipt_guard()""",
]
RECEIPT_POSTGRESQL_DROP = [
    "DROP TRIGGER IF EXISTS trg_payments_receipt_guard ON payments",
    "DROP FUNCTION IF EXISTS payments_receipt_guard()",
]


# ------------------------------------------------------------------ Phase 21 part 3: payment evidence
# ``payment_evidence`` rows are what a gateway callback / bank statement SAID. Never deletable, and the facts
# (provider, event, references, amount) can never change. Only the link to a payment (matched_payment_id,
# match_note) may be filled in later.
EVIDENCE_SQLITE = [
    """CREATE TRIGGER IF NOT EXISTS trg_payment_evidence_no_delete
BEFORE DELETE ON payment_evidence
BEGIN SELECT RAISE(ABORT, 'payment evidence cannot be deleted'); END""",
    """CREATE TRIGGER IF NOT EXISTS trg_payment_evidence_facts
BEFORE UPDATE ON payment_evidence
WHEN NEW.provider <> OLD.provider OR NEW.event_id <> OLD.event_id OR NEW.amount <> OLD.amount
  OR NEW.evidence_status <> OLD.evidence_status OR NEW.gateway_payment_id IS NOT OLD.gateway_payment_id
  OR NEW.bank_reference IS NOT OLD.bank_reference OR NEW.upi_reference IS NOT OLD.upi_reference
BEGIN SELECT RAISE(ABORT, 'the facts of payment evidence cannot be changed'); END""",
]
EVIDENCE_SQLITE_DROP = [
    "DROP TRIGGER IF EXISTS trg_payment_evidence_no_delete",
    "DROP TRIGGER IF EXISTS trg_payment_evidence_facts",
]
EVIDENCE_POSTGRESQL = [
    """CREATE OR REPLACE FUNCTION payment_evidence_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'payment evidence cannot be deleted';
  END IF;
  IF NEW.provider <> OLD.provider OR NEW.event_id <> OLD.event_id OR NEW.amount <> OLD.amount
     OR NEW.evidence_status <> OLD.evidence_status
     OR NEW.gateway_payment_id IS DISTINCT FROM OLD.gateway_payment_id
     OR NEW.bank_reference IS DISTINCT FROM OLD.bank_reference
     OR NEW.upi_reference IS DISTINCT FROM OLD.upi_reference THEN
    RAISE EXCEPTION 'the facts of payment evidence cannot be changed';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql""",
    """CREATE TRIGGER trg_payment_evidence_guard BEFORE UPDATE OR DELETE ON payment_evidence
FOR EACH ROW EXECUTE FUNCTION payment_evidence_guard()""",
]
EVIDENCE_POSTGRESQL_DROP = [
    "DROP TRIGGER IF EXISTS trg_payment_evidence_guard ON payment_evidence",
    "DROP FUNCTION IF EXISTS payment_evidence_guard()",
]
