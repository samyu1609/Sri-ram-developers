from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableJSON, PortableUUID, TimestampMixin, UUIDMixin


class Notification(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "notifications"

    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    notification_type = Column(String(50), default="INFO", index=True, nullable=False)
    is_read = Column(Boolean, default=False, index=True, nullable=False)
    read_at = Column(DateTime(timezone=True), nullable=True)
    # Phase 22: names the EVENT (e.g. "payment:<id>:VERIFIED") so a retried request cannot notify the same person twice.
    # NULL = no de-duplication (several NULLs are allowed by the unique constraint on both PostgreSQL and SQLite).
    dedupe_key = Column(String(120), nullable=True)

    __table_args__ = (UniqueConstraint("user_id", "dedupe_key", name="uq_notifications_user_dedupe"),)

    # Relationships
    user = relationship("User", back_populates="notifications")


class AuditLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "audit_logs"

    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(100), index=True, nullable=False)
    entity_name = Column(String(100), index=True, nullable=False)
    entity_id = Column(String(100), index=True, nullable=True)
    ip_address = Column(String(50), nullable=True)
    old_values = Column(PortableJSON, nullable=True)
    new_values = Column(PortableJSON, nullable=True)

    # Relationships
    user = relationship("User", back_populates="audit_logs")


class IdSequence(Base):
    """Transactional allocator used by SQLite and non-PostgreSQL test databases."""
    __tablename__ = "id_sequences"

    name = Column(String(40), primary_key=True)
    value = Column(Integer, nullable=False)
