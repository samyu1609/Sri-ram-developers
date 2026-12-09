"""Phase 20 - CSV / Excel / PDF export of portfolio rows.

Always masked (mobile, e-mail); never any Aadhaar, PAN, bank, credential or document location. Row counts are
capped (``PORTFOLIO_EXPORT_MAX_ROWS``; PDF 2000) so an export can never be an unbounded request; over the cap the
caller must narrow the filters. Spreadsheet cells that could be read as formulas are neutralised.
"""
import csv
import io
from datetime import datetime, timezone
from typing import Dict, List, Optional

from sqlalchemy.orm import Query

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.member_onboarding import MemberRegistration
from backend.app.services import portfolio_service as ps

PDF_MAX_ROWS = 2000
FORMATS = {"csv": ("text/csv; charset=utf-8", "csv"),
           "xlsx": ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx"),
           "pdf": ("application/pdf", "pdf")}
BASE_HEADERS = ["Member ID", "Full name", "Mobile (masked)", "E-mail (masked)", "Status", "KYC status",
                "Onboarding %", "City", "Registered on"]
LEADER_HEADERS = ["Leader ID", "Leader reference", "Leader name"]


def safe_cell(v) -> str:
    """Neutralise CSV/Excel formula injection (cells starting with = + - @ or control characters)."""
    s = "" if v is None else str(v)
    return "'" + s if s[:1] in ("=", "+", "-", "@", "\t", "\r") else s


def collect(q: Query, *, include_leader: bool, leaders: Optional[Dict] = None, fmt: str = "csv") -> List[List[str]]:
    cap = min(settings.PORTFOLIO_EXPORT_MAX_ROWS, PDF_MAX_ROWS) if fmt == "pdf" else settings.PORTFOLIO_EXPORT_MAX_ROWS
    total = q.order_by(None).count()
    if total > cap:
        raise AppException(f"This export has {total} rows; the limit is {cap}. Narrow the filters"
                           + (" or use CSV/Excel." if fmt == "pdf" else "."), 422, "EXPORT_TOO_LARGE")
    rows: List[List[str]] = []
    for r in q.order_by(MemberRegistration.created_at.desc(), MemberRegistration.id).all():
        d = ps.customer_row(r)
        row = [d["member_login_id"] or "", d["full_name"], d["mobile_masked"], d["email_masked"], d["status"],
               d["kyc_status"], d["onboarding"]["percent"], d["city"] or "", (d["registered_at"] or "")[:10]]
        if include_leader:
            a: Optional[LeaderAccount] = (leaders or {}).get(r.leader_account_id)
            row += [a.login_id if a else "", a.reference_id if a else "", a.user.full_name if a and a.user else ""]
        rows.append([safe_cell(c) for c in row])
    return rows


def render(fmt: str, headers: List[str], rows: List[List[str]], title: str) -> bytes:
    if fmt == "csv":
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(headers)
        w.writerows(rows)
        return ("\ufeff" + buf.getvalue()).encode("utf-8")           # BOM so Excel reads UTF-8 names correctly
    if fmt == "xlsx":
        from openpyxl import Workbook
        wb = Workbook(write_only=True)
        ws = wb.create_sheet("Portfolio")
        ws.append(headers)
        for r in rows:
            ws.append(r)
        out = io.BytesIO()
        wb.save(out)
        return out.getvalue()
    if fmt == "pdf":
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4, landscape
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
        out = io.BytesIO()
        doc = SimpleDocTemplate(out, pagesize=landscape(A4), leftMargin=24, rightMargin=24, topMargin=24, bottomMargin=24,
                                title=title)
        st = getSampleStyleSheet()
        stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        data = [headers] + [[str(c) for c in r] for r in rows]
        t = Table(data, repeatRows=1)
        t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1f2937")),
                               ("TEXTCOLOR", (0, 0), (-1, 0), colors.white), ("FONTSIZE", (0, 0), (-1, -1), 7),
                               ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
                               ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f3f4f6")])]))
        doc.build([Paragraph(title, st["Title"]),
                   Paragraph(f"Generated {stamp}. Contact details are masked. Identity, bank and credential data are never exported.", st["Normal"]),
                   Spacer(1, 8), t])
        return out.getvalue()
    raise AppException("Unsupported export format", 422, "BAD_FORMAT")
