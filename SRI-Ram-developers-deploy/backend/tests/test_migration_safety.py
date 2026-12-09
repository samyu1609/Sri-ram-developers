"""Regression coverage for preserving legacy rows during the ERP schema upgrade."""
import importlib.util
from pathlib import Path
import re
from types import ModuleType
import uuid

import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
import pytest


VERSIONS = Path(__file__).resolve().parents[1] / "alembic" / "versions"
INITIAL = VERSIONS / "250a51d4ed8d_initial_schema.py"
ERP = VERSIONS / "7b3c9e1a4f20_rera_compliant_estate_erp.py"


def _load_initial_sqlite_compatible():
    """Adapt PostgreSQL-only defaults/types in memory for the SQLite QA fixture."""
    source = INITIAL.read_text(encoding="utf-8")
    source = source.replace("sa.text('now()')", "sa.text('CURRENT_TIMESTAMP')")
    source = source.replace("postgresql.JSONB(astext_type=sa.Text())", "sa.JSON()")
    module = ModuleType("initial_sqlite_fixture")
    exec(compile(source, str(INITIAL), "exec"), module.__dict__)
    return module


def _load_erp_migration():
    spec = importlib.util.spec_from_file_location("erp_additive_migration", ERP)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _run(connection, fn):
    with Operations.context(MigrationContext.configure(connection)):
        fn()


def test_erp_upgrade_preserves_existing_business_records_and_is_repeatable():
    engine = sa.create_engine("sqlite://")
    migration = _load_erp_migration()
    fixture = _load_initial_sqlite_compatible()
    with engine.begin() as connection:
        _run(connection, fixture.upgrade)
        user_id, plan_id = str(uuid.uuid4()), str(uuid.uuid4())
        _run(connection, lambda: connection.execute(sa.text(
            "INSERT INTO users (id,email,hashed_password,full_name,is_active,is_verified) "
            "VALUES (:id,'qa@example.invalid','hash','QA Fixture',1,1)"
        ), {"id": user_id}))
        _run(connection, lambda: connection.execute(sa.text(
            "INSERT INTO membership_plans "
            "(id,plan_code,name,tier,joining_fee,validity_days,is_active) "
            "VALUES (:id,'QA-PLAN','QA Fixture','LEGACY',1,365,1)"
        ), {"id": plan_id}))
        _run(connection, lambda: connection.execute(sa.text(
            "INSERT INTO memberships "
            "(id,user_id,plan_id,membership_number,status,start_date,expiry_date) "
            "VALUES (:id,:user,:plan,'QA-MEMBER-1','ACTIVE','2026-01-01','2027-01-01')"
        ), {"id": str(uuid.uuid4()), "user": user_id, "plan": plan_id}))
        _run(connection, lambda: connection.execute(sa.text(
            "INSERT INTO land_records "
            "(id,survey_number,plot_number,layout_name,location,city,state,total_area_sqft," 
            "price_per_sqft,total_valuation,status,legal_clearance_status) "
            "VALUES (:id,'QA-SURVEY','QA-PLOT','Legacy layout','Test location','Test city','TN'," 
            "1200,100,120000,'AVAILABLE','PENDING')"
        ), {"id": str(uuid.uuid4())}))
        _run(connection, lambda: connection.execute(sa.text(
            "INSERT INTO payments "
            "(id,user_id,transaction_reference,amount,currency,payment_method,status) "
            "VALUES (:id,:user,'QA-PAY-1',10,'INR','TEST','PENDING')"
        ), {"id": str(uuid.uuid4()), "user": user_id}))
        financial_id = str(uuid.uuid4())
        _run(connection, lambda: connection.execute(sa.text(
            "INSERT INTO financial_transactions "
            "(id,user_id,transaction_type,amount,balance_after,status,reference_number) "
            "VALUES (:id,:user,'QA_LEGACY',10,10,'RECORDED','QA-FIN-1')"
        ), {"id": financial_id, "user": user_id}))
        _run(connection, lambda: connection.execute(sa.text(
            "INSERT INTO hierarchy_relationships "
            "(id,parent_user_id,child_user_id,level,relationship_type,is_active) "
            "VALUES (:id,:user,:user,1,'QA_FIXTURE',1)"
        ), {"id": str(uuid.uuid4()), "user": user_id}))
        _run(connection, lambda: connection.execute(sa.text(
            "INSERT INTO commission_ledger "
            "(id,transaction_id,beneficiary_user_id,source_user_id,rate_percentage,commission_amount,status) "
            "VALUES (:id,:transaction,:user,:user,0,0,'RECORDED')"
        ), {"id": str(uuid.uuid4()), "transaction": financial_id, "user": user_id}))

        _run(connection, migration.upgrade)
        _run(connection, migration.upgrade)  # recovery after a partially recorded deployment

        for table in ("memberships", "hierarchy_relationships", "commission_ledger"):
            assert sa.inspect(connection).has_table(table)
        assert connection.scalar(sa.text("SELECT COUNT(*) FROM memberships")) == 1
        assert connection.scalar(sa.text("SELECT COUNT(*) FROM hierarchy_relationships")) == 1
        assert connection.scalar(sa.text("SELECT COUNT(*) FROM commission_ledger")) == 1
        assert connection.scalar(sa.text("SELECT COUNT(*) FROM land_records")) == 1
        assert connection.scalar(sa.text("SELECT COUNT(*) FROM payments")) == 1
        assert connection.scalar(sa.text("SELECT COUNT(*) FROM financial_transactions")) == 1
        assert connection.scalar(sa.text("SELECT membership_number FROM memberships")) == "QA-MEMBER-1"
        assert connection.scalar(sa.text("SELECT reference_number FROM financial_transactions")) == "QA-FIN-1"
        assert {"layout_name", "total_valuation"}.issubset(
            {column["name"] for column in sa.inspect(connection).get_columns("land_records")}
        )
        assert "layout_project_id" in {
            column["name"] for column in sa.inspect(connection).get_columns("land_records")
        }
    engine.dispose()


def test_erp_migration_has_no_destructive_upgrade_operations():
    source = ERP.read_text(encoding="utf-8")
    upgrade = source.split("def upgrade() -> None:", 1)[1].split("def downgrade() -> None:", 1)[0]
    assert not re.search(r"op\.drop_(?:table|column|constraint|index)\s*\(", upgrade)


def test_erp_downgrade_fails_closed_without_running_ddl():
    migration = _load_erp_migration()
    with pytest.raises(RuntimeError, match="intentionally unsupported"):
        migration.downgrade()
