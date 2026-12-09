"""Phase 21 part 3 - brokerage eligibility.

Brokerage may be calculated only once the buyer has paid at least ``BROKERAGE_MIN_PAID_PERCENT`` of the agreed
price. "Paid" is ``booking.total_paid_amount``, which only ever grows on VERIFIED payments and shrinks on approved
refunds - never on callbacks, statement lines or unverified submissions.
"""
from decimal import Decimal

from backend.app.core.config import settings

TWO_DP = Decimal("0.01")


def paid_percent(total_paid, agreed_total) -> Decimal:
    agreed = Decimal(str(agreed_total or 0))
    if agreed <= 0:
        return Decimal("0.00")
    return (Decimal(str(total_paid or 0)) * Decimal(100) / agreed).quantize(TWO_DP)


def eligibility(booking) -> dict:
    required = Decimal(settings.BROKERAGE_MIN_PAID_PERCENT)
    agreed = Decimal(str(booking.agreed_total_price or 0))
    paid = Decimal(str(booking.total_paid_amount or 0))
    # Compare amounts, not rounded percentages: 9.996% must not round up into eligibility.
    needed = (agreed * required / Decimal(100)).quantize(TWO_DP)
    return {
        "eligible": agreed > 0 and paid > 0 and paid >= needed,
        "paid_percent": str(paid_percent(paid, agreed)),
        "required_percent": str(required),
        "paid_amount": str(paid.quantize(TWO_DP)),
        "required_amount": str(needed),
        "shortfall": str(max(needed - paid, Decimal("0.00")).quantize(TWO_DP)),
    }
