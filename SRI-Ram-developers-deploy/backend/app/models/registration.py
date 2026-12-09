from sqlalchemy import Column, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class RegistrationApprovalHistory(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "registration_approval_history"

    subject_type = Column(String(20), nullable=False, index=True)  # MEMBER / LEADER
    subject_id = Column(String(64), nullable=False, index=True)
    stage = Column(String(40), nullable=False)
    decision = Column(String(30), nullable=False)
    reason = Column(Text, nullable=True)
    actor_user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor = relationship("User", foreign_keys=[actor_user_id])


class RegistrationActivationToken(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "registration_activation_tokens"
    __table_args__ = (Index("ix_registration_activation_token_hash", "token_hash", unique=True),)

    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    purpose = Column(String(20), nullable=False)  # MEMBER / LEADER
    token_hash = Column(String(64), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    used_at = Column(DateTime(timezone=True), nullable=True)
    user = relationship("User")
