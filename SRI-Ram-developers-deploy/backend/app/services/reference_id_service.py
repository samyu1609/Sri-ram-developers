"""Generate opaque, non-sequential referral references in disjoint global namespaces."""
import secrets


def new_referral_reference_id(kind: str) -> str:
    prefix = {"leader": "SRC-L-", "member": "SRC-M-"}.get(kind)
    if not prefix:
        raise ValueError("Unknown referral reference type")
    # 144 bits of cryptographic randomness makes the server-issued token infeasible to guess.
    return prefix + secrets.token_urlsafe(18)
