import uuid
from sqlalchemy import Column, DateTime, JSON, Text, Uuid, func
from sqlalchemy.dialects.postgresql import JSONB
from backend.app.core.database import Base

# Portable UUID and JSONB types: native UUID/JSONB on PostgreSQL, CHAR(32)/JSON on SQLite.
PortableUUID = Uuid(as_uuid=True)
PortableJSON = JSON().with_variant(JSONB(astext_type=Text()), "postgresql")


class TimestampMixin:
    """Provides standard UTC audit timestamps."""
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class UUIDMixin:
    """Provides standard UUID primary keys."""
    id = Column(PortableUUID, primary_key=True, default=uuid.uuid4, index=True)
