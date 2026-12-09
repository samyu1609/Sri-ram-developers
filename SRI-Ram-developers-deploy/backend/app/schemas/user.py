from datetime import datetime
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class RoleSimple(BaseModel):
    id: UUID
    name: str
    display_name: str

    model_config = ConfigDict(from_attributes=True)


class UserBase(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=150)
    phone: Optional[str] = Field(None, max_length=20)


class UserCreate(UserBase):
    password: str = Field(..., min_length=8, max_length=128)
    # NOTE: roles are never accepted from the client. New accounts always get CUSTOMER.


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None


class UserResponse(UserBase):
    id: UUID
    login_id: Optional[str] = None
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime
    roles: List[RoleSimple] = []

    model_config = ConfigDict(from_attributes=True)


class MeResponse(UserResponse):
    """Superset of UserResponse; the frontend reads portal/permissions from here, never guesses."""
    portal: Optional[str] = None
    eligible_portals: List[str] = []
    profile: Optional[str] = None
    dashboard_path: Optional[str] = None
    permissions: List[str] = []


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    expires_in: Optional[int] = None  # access-token lifetime, seconds
    portal: Optional[str] = None
    dashboard_path: Optional[str] = None
    permissions: List[str] = []
    user: UserResponse


def validate_password_strength(password: str, *, forbidden: Optional[List[str]] = None) -> str:
    if len(password) < 8 or len(password) > 128:
        raise ValueError("Password must be 8-128 characters long")
    if not any(c.isalpha() for c in password) or not any(c.isdigit() for c in password):
        raise ValueError("Password must contain at least one letter and one number")
    lowered = password.lower()
    for item in forbidden or []:
        if item and len(item) >= 4 and item.lower() in lowered:
            raise ValueError("Password must not contain your login ID or email")
    return password


class LoginRequest(BaseModel):
    """Portal-aware login. ``email`` is accepted as a backward-compatible alias of ``identifier``."""
    identifier: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128, repr=False)
    # The public login page always sends the selected portal. Non-browser callers (scripts,
    # older tests) may omit it: the server then uses the account's own resolved portal, which
    # can never widen access, only select the one the account is entitled to.
    portal: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def _accept_email_alias(cls, data):
        if isinstance(data, dict) and "identifier" not in data and data.get("email"):
            data = {**data, "identifier": data["email"]}
        return data

    @field_validator("identifier")
    @classmethod
    def _strip_identifier(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 3:
            raise ValueError("Enter your Login ID or email")
        return v

    @field_validator("portal")
    @classmethod
    def _portal_known(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not str(v).strip():
            return None
        v = v.strip().upper()
        if v not in {"ADMIN", "LEADER", "MEMBER", "STAFF"}:
            raise ValueError("portal must be one of ADMIN, LEADER, MEMBER, STAFF")
        return v


class RefreshRequest(BaseModel):
    # Optional: browsers send the HttpOnly cookie instead; scripts may still send it in the body.
    refresh_token: Optional[str] = Field(None, min_length=20, max_length=512, repr=False)


class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = Field(None, max_length=512, repr=False)


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=255)


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=20, max_length=512, repr=False)
    new_password: str = Field(..., min_length=8, max_length=128, repr=False)
