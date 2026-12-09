"""Phase 19 - application-level encryption for sensitive personal data (Aadhaar, PAN, bank account).

* Fernet (AES-128-CBC + HMAC-SHA256) from the ``cryptography`` package; keys come from
  ``FIELD_ENCRYPTION_KEYS`` (comma separated, newest first, so keys can be rotated).
* Lookups/uniqueness use ``blind_index`` (HMAC-SHA256 with a key derived from the same secret), so the
  database never needs the plaintext to detect duplicates.
* Outside development/test a missing key is a startup error (see config). In development an
  ephemeral per-process key is generated and a warning is logged: data written then is unreadable
  after restart - this is intentional so a dev key can never be mistaken for a real one.
"""
import hashlib
import hmac
from functools import lru_cache
from typing import List, Optional

from cryptography.fernet import Fernet, InvalidToken, MultiFernet

from backend.app.core.config import settings
from backend.app.core.logging import logger

PREFIX = "enc1:"


class FieldCryptoError(RuntimeError):
    pass


@lru_cache(maxsize=1)
def _keys() -> List[bytes]:
    raw = [k.strip() for k in settings.FIELD_ENCRYPTION_KEYS.split(",") if k.strip()]
    if raw:
        for k in raw:
            try:
                Fernet(k.encode())
            except Exception as exc:
                raise FieldCryptoError("FIELD_ENCRYPTION_KEYS contains an invalid Fernet key") from exc
        return [k.encode() for k in raw]
    if settings.ENVIRONMENT.lower() not in ("development", "dev", "local", "test"):
        raise FieldCryptoError("FIELD_ENCRYPTION_KEYS is not configured")
    logger.warning("FIELD_ENCRYPTION_KEYS not set: using an EPHEMERAL development key (data will not survive restart).")
    return [Fernet.generate_key()]


def _fernet() -> MultiFernet:
    return MultiFernet([Fernet(k) for k in _keys()])


def reset_cache() -> None:
    """Tests only."""
    _keys.cache_clear()


def encrypt(plain: Optional[str]) -> Optional[str]:
    if plain is None or plain == "":
        return None
    return PREFIX + _fernet().encrypt(plain.encode("utf-8")).decode("ascii")


def decrypt(token: Optional[str]) -> Optional[str]:
    if not token:
        return None
    if not token.startswith(PREFIX):
        raise FieldCryptoError("Value is not an encrypted field")
    try:
        return _fernet().decrypt(token[len(PREFIX):].encode("ascii")).decode("utf-8")
    except InvalidToken as exc:
        raise FieldCryptoError("Encrypted field cannot be decrypted with the configured keys") from exc


def blind_index(kind: str, plain: str) -> str:
    """Deterministic keyed hash for duplicate detection. ``kind`` separates namespaces (AADHAAR, PAN ...)."""
    key = hashlib.sha256(b"blind-index|" + _keys()[0]).digest()
    return hmac.new(key, f"{kind}|{plain.strip().upper()}".encode("utf-8"), hashlib.sha256).hexdigest()


def mask_aadhaar(plain: Optional[str]) -> Optional[str]:
    return None if not plain else "XXXX XXXX " + plain[-4:]


def mask_pan(plain: Optional[str]) -> Optional[str]:
    return None if not plain else plain[:2] + "*" * max(len(plain) - 3, 1) + plain[-1:]


def mask_account(plain: Optional[str]) -> Optional[str]:
    return None if not plain else "*" * max(len(plain) - 4, 2) + plain[-4:]
