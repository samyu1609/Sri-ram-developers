"""Create the construction tables that the models use but no earlier migration created.

Revision ID: e9f0a1b2c3d4
Revises: d8e9f0a1b2c3
"""
from typing import Sequence, Union

from alembic import op

from backend.app.core.database import Base
import backend.app.models.construction  # noqa: F401  (registers the tables)

revision: str = "e9f0a1b2c3d4"
down_revision: Union[str, None] = "d8e9f0a1b2c3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _tables():
    return [t for t in Base.metadata.sorted_tables if t.name.startswith("construction_")]


def upgrade() -> None:
    Base.metadata.create_all(bind=op.get_bind(), tables=_tables(), checkfirst=True)


def downgrade() -> None:
    # Deliberately keeps the tables: they may hold records created before this revision.
    pass
