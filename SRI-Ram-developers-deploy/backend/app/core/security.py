import base64
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Union
import jwt
from backend.app.core.config import settings
from backend.app.core.logging import logger

try:
    from argon2 import PasswordHasher
    from argon2.exceptions import VerifyMismatchError, VerificationError, InvalidHashError

    _ph = PasswordHasher(
        time_cost=2,
        memory_cost=19456,  # 19 MiB
        parallelism=1,
        hash_len=32,
        salt_len=16,
    )
    HAS_ARGON2 = True
except ImportError:  # pragma: no cover - fallback when argon2-cffi is not installed
    _ph = None
    HAS_ARGON2 = False
    logger.warning("argon2-cffi not installed; using stdlib scrypt password hashing fallback.")


def _scrypt_hash(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    salt_b64 = base64.b64encode(salt).decode("ascii")
    digest_b64 = base64.b64encode(digest).decode("ascii")
    return f"$scrypt$n=16384$r=8$p=1${salt_b64}${digest_b64}"


def _scrypt_verify(plain_password: str, hashed_password: str) -> bool:
    try:
        parts = hashed_password.split("$")
        if len(parts) != 7 or parts[1] != "scrypt":
            return False
        n = int(parts[2].split("=")[1])
        r = int(parts[3].split("=")[1])
        p = int(parts[4].split("=")[1])
        salt = base64.b64decode(parts[5].encode("ascii"))
        expected = base64.b64decode(parts[6].encode("ascii"))
        candidate = hashlib.scrypt(plain_password.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=len(expected))
        return hmac.compare_digest(candidate, expected)
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    """Generate a secure password hash (Argon2id preferred, scrypt fallback)."""
    if HAS_ARGON2 and _ph is not None:
        return _ph.hash(password)
    return _scrypt_hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against an Argon2id or scrypt hash."""
    if hashed_password.startswith("$scrypt$"):
        return _scrypt_verify(plain_password, hashed_password)
    if HAS_ARGON2 and _ph is not None:
        try:
            return _ph.verify(hashed_password, plain_password)
        except (VerifyMismatchError, VerificationError, InvalidHashError):
            return False
        except Exception as e:
            logger.error(f"Error during password verification: {e}")
            return False
    return False


def create_access_token(
    subject: Union[str, Any],
    expires_delta: Optional[timedelta] = None,
    claims: Optional[Dict[str, Any]] = None,
) -> str:
    """Create a signed JWT access token."""
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode = {
        "exp": expire,
        "iat": now,
        "nbf": now,
        "sub": str(subject),
        "jti": secrets.token_hex(16),
        "typ": "access",
    }
    if claims:
        # Reserved claims can never be overridden by caller-supplied claims.
        to_encode.update({k: v for k, v in claims.items() if k not in {"exp", "iat", "nbf", "sub", "jti", "typ"}})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Decode and validate a JWT access token."""
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except jwt.PyJWTError as e:
        logger.warning(f"JWT decode error: {e}")
        return None


def generate_opaque_token() -> str:
    """Random URL-safe token for refresh / password-reset links (shown once, stored hashed)."""
    return secrets.token_urlsafe(48)


def hash_token(token: str) -> str:
    """sha256 hex digest used to store opaque tokens. High-entropy input, so no salt needed."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def hash_identifier(identifier: str) -> str:
    """Stable hash of a login identifier for throttling without keeping the raw value."""
    return hashlib.sha256(identifier.strip().lower().encode("utf-8")).hexdigest()
