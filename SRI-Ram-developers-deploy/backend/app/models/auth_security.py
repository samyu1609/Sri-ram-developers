"""Phase 17 authentication storage: refresh tokens, revoked access tokens, login attempts.

Only hashes are stored. No plaintext password, refresh token or reset token is persisted.
"""
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, String
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class AuthRefreshToken(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "auth_refresh_tokens"
    __table_args__ = (Index("ix_auth_refresh_tokens_token_hash", "token_hash", unique=True),)

    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    family_id = Column(PortableUUID, nullable=False, index=True)   # one family per login session
    token_hash = Column(String(64), nullable=False)                # sha256 hex of the opaque token
    portal = Column(String(10), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    revoked_at = Column(DateTime(timezone=True), nullable=True)
    revoked_reason = Column(String(30), nullable=True)             # ROTATED / LOGOUT / REUSE / PASSWORD_RESET
    ip_address = Column(String(50), nullable=True)


class RevokedToken(Base):
    """Access-token ids (jti) revoked before natural expiry (logout). Purged after expiry."""
    __tablename__ = "auth_revoked_tokens"

    jti = Column(String(64), primary_key=True)
    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    revoked_at = Column(DateTime(timezone=True), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)


class LoginAttempt(Base, UUIDMixin, TimestampMixin):
    """Throttling + forensic trail. The identifier is stored only as a sha256 hash."""
    __tablename__ = "auth_login_attempts"

    identifier_hash = Column(String(64), nullable=False, index=True)
    ip_address = Column(String(50), nullable=True, index=True)
    portal = Column(String(10), nullable=True)
    kind = Column(String(20), nullable=False, default="LOGIN")     # LOGIN / RESET_REQUEST
    success = Column(Boolean, nullable=False, default=False)
    reason = Column(String(40), nullable=True)
