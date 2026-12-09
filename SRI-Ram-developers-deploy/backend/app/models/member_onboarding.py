"""Phase 19 - Leader-owned member onboarding.

Tables
  leader_invitations     one row per Leader invitation link (token stored hashed). The shared link opens NEW drafts only;
                         each draft is then driven by its own single-use-per-applicant access token
  member_registrations   the application: personal/contact data, verification state, approval state
  otp_challenges         hashed OTPs for mobile / e-mail verification (attempt-limited, expiring, single use)
  member_id_counters     per-month counter for Member Login IDs (MB-YYYYMM-NNNN)

Sensitive columns (Aadhaar, PAN, bank account) hold Fernet ciphertext only; ``*_hash`` columns are keyed
blind indexes used for duplicate detection. Nothing here is ever sent to a Leader.
"""
from sqlalchemy import (
    Boolean, CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint, text,
)
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin

REGISTRATION_STATUSES = (
    "DRAFT",                 # created from an invitation, verification in progress
    "PENDING_APPROVAL",      # mobile + e-mail verified, password set, consents accepted
    "APPROVED",              # Admin approved; Member Login ID issued, account active
    "REJECTED",              # Admin rejected (reason mandatory)
    "WITHDRAWN",             # applicant or Admin abandoned the draft
)
OTP_CHANNELS = ("MOBILE", "EMAIL")
# Statuses that occupy one of the Leader's 128 slots.
CAPACITY_STATUSES = ("DRAFT", "PENDING_APPROVAL", "APPROVED")


class MemberIdCounter(Base):
    __tablename__ = "member_id_counters"
    period = Column(String(6), primary_key=True)
    last_value = Column(Integer, nullable=False)


class LeaderInvitation(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "leader_invitations"
    __table_args__ = (
        Index("uq_leader_invitation_token_hash", "token_hash", unique=True),
        # at most one live invitation per Leader; rotating revokes the previous one
        Index("uq_leader_invitation_one_live", "leader_account_id", unique=True,
              postgresql_where=text("revoked_at IS NULL"), sqlite_where=text("revoked_at IS NULL")),
    )

    leader_account_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"),
                               nullable=False, index=True)
    token_hash = Column(String(64), nullable=False)
    token_enc = Column(Text, nullable=True)       # Fernet ciphertext so the Leader can re-display the link/QR
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked_at = Column(DateTime(timezone=True), nullable=True)
    created_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)


class MemberRegistration(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "member_registrations"
    __table_args__ = (
        CheckConstraint(
            "status IN ('DRAFT','PENDING_APPROVAL','APPROVED','REJECTED','WITHDRAWN')",
            name="ck_member_registrations_status",
        ),
        CheckConstraint("tree_level BETWEEN 1 AND 7", name="ck_member_registrations_tree_level"),
        CheckConstraint("placement_side IS NULL OR placement_side IN ('LEFT','RIGHT')", name="ck_member_registrations_tree_side"),
        # One approved member per first-level slot number. Slots 1-2 are the standard pair; 3+ exist only while an
        # Admin slot grant (leader_slot_grants) is active. placement_side stays LEFT/RIGHT for display only.
        Index("uq_member_tree_root_slot", "leader_account_id", "root_slot_no", unique=True,
              postgresql_where=text("parent_registration_id IS NULL AND root_slot_no IS NOT NULL AND status = 'APPROVED'"),
              sqlite_where=text("parent_registration_id IS NULL AND root_slot_no IS NOT NULL AND status = 'APPROVED'")),
        Index("uq_member_tree_child_side", "parent_registration_id", "placement_side", unique=True,
              postgresql_where=text("parent_registration_id IS NOT NULL AND placement_side IS NOT NULL AND status = 'APPROVED'"),
              sqlite_where=text("parent_registration_id IS NOT NULL AND placement_side IS NOT NULL AND status = 'APPROVED'")),
        # A mobile number / e-mail may belong to ONE live application. A rejected/withdrawn one frees it.
        Index("uq_member_reg_mobile_live", "mobile", unique=True,
              postgresql_where=text("status NOT IN ('REJECTED','WITHDRAWN')"),
              sqlite_where=text("status NOT IN ('REJECTED','WITHDRAWN')")),
        Index("uq_member_reg_email_live", "email", unique=True,
              postgresql_where=text("status NOT IN ('REJECTED','WITHDRAWN')"),
              sqlite_where=text("status NOT IN ('REJECTED','WITHDRAWN')")),
        Index("uq_member_reg_aadhaar_live", "aadhaar_hash", unique=True,
              postgresql_where=text("aadhaar_hash IS NOT NULL AND status NOT IN ('REJECTED','WITHDRAWN')"),
              sqlite_where=text("aadhaar_hash IS NOT NULL AND status NOT IN ('REJECTED','WITHDRAWN')")),
        Index("ix_member_reg_leader_created", "leader_account_id", "created_at"),
        Index("uq_member_reg_pan_live", "pan_hash", unique=True,
              postgresql_where=text("pan_hash IS NOT NULL AND status NOT IN ('REJECTED','WITHDRAWN')"),
              sqlite_where=text("pan_hash IS NOT NULL AND status NOT IN ('REJECTED','WITHDRAWN')")),
    )

    # --- ownership (set from the invitation, never from client input)
    leader_account_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"),
                               nullable=False, index=True)
    parent_registration_id = Column(PortableUUID, ForeignKey("member_registrations.id", ondelete="RESTRICT"), nullable=True, index=True)
    tree_level = Column(Integer, nullable=False, default=1, server_default="1")
    placement_side = Column(String(5), nullable=True)
    root_slot_no = Column(Integer, nullable=True)           # first-level slot number (1..); NULL below level 1
    invitation_id = Column(PortableUUID, ForeignKey("leader_invitations.id", ondelete="RESTRICT"), nullable=False)

    # Per-applicant secret returned ONCE when the draft is created; stored hashed. The shared invitation
    # token only opens a new draft - it can never read or change an existing registration.
    access_token_hash = Column(String(64), nullable=False, unique=True)

    status = Column(String(20), default="DRAFT", nullable=False, index=True)
    status_reason = Column(Text, nullable=True)

    # --- personal + contact
    full_name = Column(String(150), nullable=False)
    father_or_spouse_name = Column(String(150), nullable=True)
    dob = Column(String(10), nullable=True)                 # ISO date; age >= 18 enforced in the service
    gender = Column(String(10), nullable=True)
    mobile = Column(String(20), nullable=False)             # canonical +91XXXXXXXXXX
    email = Column(String(255), nullable=False)             # lower-case
    address_line1 = Column(String(255), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    postal_code = Column(String(12), nullable=True)

    # --- verification state
    mobile_verified_at = Column(DateTime(timezone=True), nullable=True)
    email_verified_at = Column(DateTime(timezone=True), nullable=True)
    # argon2/scrypt hash only - the plaintext password never touches the database
    password_hash = Column(String(255), nullable=True)
    password_set_at = Column(DateTime(timezone=True), nullable=True)

    # --- consent evidence
    privacy_notice_version = Column(String(20), nullable=True)
    terms_version = Column(String(20), nullable=True)
    consent_accepted_at = Column(DateTime(timezone=True), nullable=True)
    consent_ip = Column(String(50), nullable=True)

    # --- sensitive fields: ciphertext + blind index (collected only when the legal flags allow)
    aadhaar_enc = Column(Text, nullable=True)
    aadhaar_hash = Column(String(64), nullable=True)
    aadhaar_last4 = Column(String(4), nullable=True)
    pan_enc = Column(Text, nullable=True)
    pan_hash = Column(String(64), nullable=True)
    bank_account_enc = Column(Text, nullable=True)
    bank_account_last4 = Column(String(4), nullable=True)
    bank_ifsc = Column(String(11), nullable=True)
    bank_name = Column(String(100), nullable=True)

    # --- decision
    submitted_at = Column(DateTime(timezone=True), nullable=True)
    decided_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    decided_at = Column(DateTime(timezone=True), nullable=True)

    # --- result of approval
    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="RESTRICT"), unique=True, nullable=True)
    member_login_id = Column(String(30), unique=True, nullable=True, index=True)
    id_period = Column(String(6), nullable=True)
    id_seq = Column(Integer, nullable=True)
    activated_at = Column(DateTime(timezone=True), nullable=True)
    version = Column(Integer, default=1, nullable=False)


class OtpChallenge(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "otp_challenges"
    __table_args__ = (
        CheckConstraint("channel IN ('MOBILE','EMAIL')", name="ck_otp_channel"),
        Index("ix_otp_reg_channel", "registration_id", "channel"),
    )

    registration_id = Column(PortableUUID, ForeignKey("member_registrations.id", ondelete="CASCADE"), nullable=False)
    channel = Column(String(10), nullable=False)
    destination_hash = Column(String(64), nullable=False, index=True)   # sha256 of the number/e-mail, for throttling
    code_hash = Column(String(64), nullable=False)                      # HMAC of the OTP, never the OTP
    provider = Column(String(20), nullable=False)                       # msg91 / smtp / local_dev
    expires_at = Column(DateTime(timezone=True), nullable=False)
    attempts = Column(Integer, default=0, nullable=False)
    consumed_at = Column(DateTime(timezone=True), nullable=True)        # verified OR superseded OR burned
    verified = Column(Boolean, default=False, nullable=False)
    delivery_status = Column(String(20), nullable=True)                 # SENT / FAILED / NOT_CONFIGURED
    ip_address = Column(String(50), nullable=True, index=True)
