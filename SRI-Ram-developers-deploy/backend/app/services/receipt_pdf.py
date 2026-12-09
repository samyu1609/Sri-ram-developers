"""Receipt PDF rendering (Phase 21 part 2).

Pure rendering: takes a plain dict, uses only ``reportlab`` and the standard library, no database and no app
imports, so it can be tested on its own. The caller (``receipt_service``) is responsible for only ever passing a
payment that is VERIFIED/REFUNDED and has an issued receipt number. This module refuses anyway.

Money arrives as Decimal/str and is formatted with Decimal arithmetic only (never float). The built-in PDF
fonts have no rupee glyph, so amounts are written as ``INR``.
"""
from __future__ import annotations

import io
from decimal import ROUND_HALF_UP, Decimal
from typing import Any, Mapping, Optional

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from xml.sax.saxutils import escape

TWO_DP = Decimal("0.01")
ISSUABLE_STATUSES = ("VERIFIED", "REFUNDED")


class ReceiptNotIssuable(ValueError):
    """The payment has no issued receipt (not verified, or no number)."""


def format_inr(value: Any) -> str:
    """Indian digit grouping with exactly two decimals, Decimal only: 1620000 -> 'INR 16,20,000.00'."""
    amount = Decimal(str(value)).quantize(TWO_DP, rounding=ROUND_HALF_UP)
    sign = "-" if amount < 0 else ""
    whole, frac = f"{abs(amount):.2f}".split(".")
    if len(whole) > 3:
        head, tail = whole[:-3], whole[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        whole = ",".join(groups + [tail])
    return f"{sign}INR {whole}.{frac}"


def _p(text: Optional[Any], style: ParagraphStyle) -> Paragraph:
    return Paragraph(escape("-" if text in (None, "") else str(text)), style)


def build_receipt_pdf(r: Mapping[str, Any]) -> bytes:
    """Render a one-page A4 receipt. ``r`` keys (all str/Decimal/None):

    receipt_number, status, issued_on, company_name, buyer_name, buyer_code, plot_number, layout_name,
    booking_number, payment_stage, payment_method, transaction_reference, amount, agreed_total,
    paid_after, balance_after, verified_by, verified_at
    """
    number = (r.get("receipt_number") or "").strip()
    status = (r.get("status") or "").upper()
    if not number or status not in ISSUABLE_STATUSES:
        raise ReceiptNotIssuable("A receipt exists only for a verified payment with an issued receipt number.")

    styles = getSampleStyleSheet()
    small = ParagraphStyle("small", parent=styles["Normal"], fontSize=8.5, leading=11, textColor=colors.HexColor("#475569"))
    cell = ParagraphStyle("cell", parent=styles["Normal"], fontSize=10, leading=13)
    label = ParagraphStyle("label", parent=cell, textColor=colors.HexColor("#64748b"), fontSize=9)
    title = ParagraphStyle("title", parent=styles["Title"], fontSize=18, leading=22, textColor=colors.HexColor("#064e3b"), alignment=0)
    company = ParagraphStyle("company", parent=styles["Heading2"], fontSize=13, leading=16, textColor=colors.HexColor("#0f172a"))

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm,
        title=f"Receipt {number}", author=str(r.get("company_name") or "Sri Ram City Home Developers"),
        subject="Payment receipt", creator="Sri Ram City Home Developers ERP",
    )
    story = [
        Paragraph(escape(str(r.get("company_name") or "Sri Ram City Home Developers")), company),
        Paragraph("PAYMENT RECEIPT", title),
        Spacer(1, 3 * mm),
    ]

    head = Table(
        [[_p("Receipt No.", label), _p(number, cell), _p("Date", label), _p(r.get("issued_on"), cell)],
         [_p("Status", label), _p("REFUNDED (see ledger)" if status == "REFUNDED" else "PAID - VERIFIED", cell),
          _p("Booking No.", label), _p(r.get("booking_number"), cell)]],
        colWidths=[28 * mm, 62 * mm, 28 * mm, 54 * mm],
    )
    head.setStyle(TableStyle([
        ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#065f46")),
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#ecfdf5")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story += [head, Spacer(1, 5 * mm)]

    rows = [
        ("Received from", r.get("buyer_name")),
        ("Customer ID", r.get("buyer_code")),
        ("Plot", f"{r.get('plot_number') or '-'}  ({r.get('layout_name') or '-'})"),
        ("Payment for", r.get("payment_stage")),
        ("Payment mode", r.get("payment_method")),
        ("Bank / UPI reference", r.get("transaction_reference")),
        ("Verified by / on", f"{r.get('verified_by') or '-'}  /  {r.get('verified_at') or '-'}"),
    ]
    body = Table([[_p(k, label), _p(v, cell)] for k, v in rows], colWidths=[48 * mm, 124 * mm])
    body.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.HexColor("#cbd5e1")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story += [body, Spacer(1, 6 * mm)]

    amount_style = ParagraphStyle("amt", parent=cell, fontSize=14, leading=18, fontName="Helvetica-Bold")
    money = [[_p("Amount received", label), Paragraph(escape(format_inr(r["amount"])), amount_style)]]
    for key, text in (("agreed_total", "Agreed total price"), ("paid_after", "Total paid after this receipt"),
                      ("balance_after", "Balance after this receipt")):
        if r.get(key) is not None:
            money.append([_p(text, label), _p(format_inr(r[key]), cell)])
    mt = Table(money, colWidths=[72 * mm, 100 * mm])
    mt.setStyle(TableStyle([
        ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#065f46")),
        ("LINEBELOW", (0, 0), (-1, -2), 0.3, colors.HexColor("#cbd5e1")),
        ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story += [mt, Spacer(1, 8 * mm)]

    notes = [
        "This receipt was generated by the system only after the payment was verified by the Accounts team against "
        "bank / gateway evidence. Balances are the ledger snapshot at the time of verification.",
        "Receipt numbers are unique and are never re-used or edited. Keep this receipt with your sale agreement.",
    ]
    if status == "REFUNDED":
        notes.insert(0, "NOTE: this payment has since been refunded through an approved refund. The refund is recorded "
                        "separately in the booking ledger; this document is not proof of a current payment.")
    refunded = r.get("refunded_amount")
    if status == "VERIFIED" and refunded and Decimal(str(refunded)) > 0:
        notes.insert(0, f"NOTE: {format_inr(refunded)} of this payment has since been refunded through an approved partial "
                        "refund. The refund is recorded separately in the booking ledger.")
    for n in notes:
        story += [Paragraph(escape(n), small), Spacer(1, 2 * mm)]

    doc.build(story)
    return buf.getvalue()
