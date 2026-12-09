"""System & Database Schema Verification Script for Sri Ram City RERA ERP."""
import os
import sys

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from fastapi.testclient import TestClient
from sqlalchemy import inspect
from backend.app.core.database import Base, engine
from backend.app.main import app


def run_verification():
    print("=" * 72)
    print("SRI RAM CITY RERA ESTATE ERP - SYSTEM VERIFICATION")
    print("=" * 72)

    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    print(f"-> Connected DB engine: {engine.dialect.name} ({len(tables)} tables)")

    model_tables = set(Base.metadata.tables.keys())
    print(f"-> ORM Metadata declares {len(model_tables)} tables.")

    client = TestClient(app)
    health_res = client.get("/api/v1/health")
    assert health_res.status_code == 200, f"Health check failed: {health_res.status_code}"
    health_data = health_res.json()
    print(f"-> Health endpoint: {health_data['status']} | DB connected={health_data['database']['connected']}")
    return True


if __name__ == "__main__":
    sys.exit(0 if run_verification() else 1)
