"""Phase 26 - Admin notices to Leaders and/or Members. Rows are never deleted; a notice is withdrawn (is_active = False)."""
from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, ForeignKey, String, Text

from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin

ANNOUNCEMENT_AUDIENCES = ("LEADERS", "MEMBERS", "ALL")


class Announcement(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "announcements"
    __table_args__ = (CheckConstraint("audience IN ('LEADERS','MEMBERS','ALL')", name="ck_announcement_audience"),)

    title = Column(String(150), nullable=False)
    body = Column(Text, nullable=False)
    audience = Column(String(10), nullable=False, default="ALL", index=True)
    is_active = Column(Boolean, nullable=False, default=True, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    created_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    withdrawn_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    withdrawn_at = Column(DateTime(timezone=True), nullable=True)
