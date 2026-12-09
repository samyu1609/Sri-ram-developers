from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Table, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin

# Association table for User <-> Role (Many to Many)
user_roles = Table(
    "user_roles",
    Base.metadata,
    Column("user_id", PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("role_id", PortableUUID, ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
)

# Association table for Role <-> Permission (Many to Many)
role_permissions = Table(
    "role_permissions",
    Base.metadata,
    Column("role_id", PortableUUID, ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
    Column("permission_id", PortableUUID, ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True),
)


class User(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "users"

    email = Column(String(255), unique=True, index=True, nullable=False)
    phone = Column(String(20), unique=True, index=True, nullable=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(150), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    # Phase 17: assigned Login ID (upper-case canonical), session invalidation cut-off.
    login_id = Column(String(60), unique=True, index=True, nullable=True)
    last_login_at = Column(DateTime(timezone=True), nullable=True)
    password_changed_at = Column(DateTime(timezone=True), nullable=True)
    tokens_valid_after = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    roles = relationship("Role", secondary=user_roles, back_populates="users", lazy="joined")
    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    buyer_profile = relationship(
        "BuyerProfile",
        foreign_keys="[BuyerProfile.user_id]",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    channel_partner = relationship(
        "ChannelPartner",
        foreign_keys="[ChannelPartner.user_id]",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    bookings = relationship(
        "PlotBooking",
        foreign_keys="[PlotBooking.buyer_user_id]",
        back_populates="buyer_user",
    )
    payments = relationship(
        "Payment",
        foreign_keys="[Payment.user_id]",
        back_populates="user",
    )
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    audit_logs = relationship("AuditLog", back_populates="user")


class Role(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "roles"

    name = Column(String(50), unique=True, index=True, nullable=False)
    display_name = Column(String(100), nullable=False)
    description = Column(String(255), nullable=True)
    is_system_role = Column(Boolean, default=False, nullable=False)

    # Relationships
    users = relationship("User", secondary=user_roles, back_populates="roles")
    permissions = relationship("Permission", secondary=role_permissions, back_populates="roles", lazy="joined")


class Permission(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "permissions"

    code = Column(String(100), unique=True, index=True, nullable=False)
    name = Column(String(150), nullable=False)
    module = Column(String(50), nullable=False)
    description = Column(String(255), nullable=True)

    # Relationships
    roles = relationship("Role", secondary=role_permissions, back_populates="permissions")


class UserProfile(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "user_profiles"

    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    avatar_url = Column(String(500), nullable=True)
    address_line1 = Column(String(255), nullable=True)
    address_line2 = Column(String(255), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    postal_code = Column(String(20), nullable=True)
    country = Column(String(100), default="India", nullable=False)
    id_proof_type = Column(String(50), nullable=True)
    id_proof_number = Column(String(100), nullable=True)
    emergency_contact = Column(String(20), nullable=True)
    bio = Column(Text, nullable=True)

    # Relationships
    user = relationship("User", back_populates="profile")
