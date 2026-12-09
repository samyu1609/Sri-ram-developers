# Final Database Integrity

## Production database — prior read-only finding, not reconnected

The 2026-12-04 Phase 1 read-only PostgreSQL audit recorded PostgreSQL 18.6, 37 physical tables, and live `alembic_version=250a51d4ed8d`. It found zero orphan rows in scalar-FK anti-joins and zero duplicate groups for the inspected user email, partner code, buyer code and payment reference keys. No personal row values were queried or printed.

The same audit found physical schema drift: the checked-in ORM expects `buyer_profiles.assigned_staff_id` and `id_sequences` that were absent from the physical database; several legacy tables were absent from ORM metadata. It also recorded `financial_transactions` column drift and older sequences not represented in Alembic history. The current source migration graph has a single head, `d8e9f0a1b2c3`, reached through `250a51d4ed8d → 7b3c9e1a4f20 → 8c4d2e5f1a90 → a5f7c91d2e44 → c7d8e9f0a1b2 → d8e9f0a1b2c3`.

`7b3c9e1a4f20` now uses additive, existence-checked DDL and retains legacy tables/columns. `backend/tests/test_migration_safety.py` successfully upgrades an isolated SQLite fixture with seeded legacy membership, hierarchy, commission, land, payment and financial rows, then repeats the migration to exercise recovery. This does not verify PostgreSQL-specific behavior or reconcile the previously observed live schema drift. Production migration remains pending until a restored PostgreSQL clone/restore drill passes.

## Isolated QA database scenarios

Created separate temporary SQLite files with SQLAlchemy metadata and synthetic-only data; all were removed after verification.

| Scenario | Leaders | Members | Unique leader refs | Unique member IDs | Unique member refs | FK check |
|---|---:|---:|---:|---:|---:|---|
| A | 32 | 128 total (4 per leader) | 32 | 128 | 128 | PASS, 0 violations |
| B | 32 | 4,096 total (128 per leader) | 32 | 4,096 | 4,096 | PASS, 0 violations |

Member reference IDs were disjoint from leader reference IDs. A copy of Scenario B was opened as a separate restored database; it retained 32 leaders and 4,096 members, with zero FK violations. This validates fixture constraints and a SQLite copy/restore drill, not a PostgreSQL production backup restore.

## Backup and completion status

An existing SQL backup file was present (`sriramcity_db_20261202_165023.sql`, 157,300 bytes). Its contents were not displayed. It was not restored because the target server/database provenance was not available. The isolated SQLite restore is the only restore drill evidenced here.

| Check | Status | Evidence |
|---|---|---|
| Migration graph/source head | PASS (source only) | Alembic reports one head, `d8e9f0a1b2c3`. |
| Current production revision and live constraints | BLOCKED | No final-phase database connection; prior read-only report documents drift. |
| Production FK/orphan/duplicate recheck | BLOCKED | Prior audit found no sampled FKs or duplicate groups; not re-run. |
| Scenario A and B unique IDs/references | PASS | Separate synthetic SQLite files; unique counts match totals. |
| Scenario A/B FK checks | PASS | `PRAGMA foreign_key_check` returned zero rows. |
| Restore drill | PASS (isolated SQLite only) | Scenario B copied to a separate database and aggregate counts/FKs checked. |
| Production backup restore | BLOCKED | No production database was touched; backup provenance/target not validated. |
| Apply migrations | BLOCKED | Destructive migration path and live/source schema drift require DBA-reviewed reconciliation. |
