"""Phase 22 part 2 - report rendering (CSV / Excel / PDF / print view). Pure functions: no database, no web framework.

Every format is produced from the SAME ``ReportTable`` object, so the PDF, the Excel file and the print view always
show identical rows and totals. Rules (see docs/rework/PHASE_22_REPORT_EXPORT_TESTS.md):
  * cells that could be read as a formula (= + - @, tab, CR) are written as text;
  * money is formatted from ``Decimal`` with Indian digit grouping;
  * dates are printed in IST together with the filter range;
  * an empty result is still a valid file ("No records");
  * file names contain only letters, digits, space and ``. _ -``.
"""
from __future__ import annotations

import csv
import html
import io
import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional

IST = timezone(timedelta(hours=5, minutes=30))

FORMATS: Dict[str, tuple] = {
    "csv": ("text/csv; charset=utf-8", "csv"),
    "xlsx": ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx"),
    "pdf": ("application/pdf", "pdf"),
    "html": ("text/html; charset=utf-8", "html"),        # print view: the browser's Print / Save as PDF
}
NO_RECORDS = "No records"


# ------------------------------------------------------------------ masking
def mask_mobile(v: Optional[str]) -> str:
    """Last 4 digits only: ``XXXXXX1234``."""
    digits = re.sub(r"\D", "", v or "")
    return "" if not digits else "X" * max(len(digits) - 4, 0) + digits[-4:]


def mask_aadhaar(v: Optional[str]) -> str:
    digits = re.sub(r"\D", "", v or "")
    return "" if not digits else "XXXX XXXX " + digits[-4:]


def mask_pan(v: Optional[str]) -> str:
    """``ABCDE1234F`` -> ``ABCDE****F``."""
    s = (v or "").strip().upper()
    return "" if not s else (s[:5] + "*" * max(len(s) - 6, 1) + s[-1:] if len(s) >= 6 else "*" * len(s))


def mask_account(v: Optional[str]) -> str:
    digits = re.sub(r"\s", "", v or "")
    return "" if not digits else "*" * max(len(digits) - 4, 2) + digits[-4:]


# ------------------------------------------------------------------ cell helpers
def safe_cell(v: Any) -> str:
    """Neutralise CSV / Excel formula injection."""
    s = "" if v is None else str(v)
    return "'" + s if s[:1] in ("=", "+", "-", "@", "\t", "\r") else s


def inr(v: Any) -> str:
    """Indian grouping, two decimals, never a float: 1234567.5 -> ``12,34,567.50``."""
    d = (v if isinstance(v, Decimal) else Decimal(str(v if v is not None else 0))).quantize(Decimal("0.01"), ROUND_HALF_UP)
    sign = "-" if d < 0 else ""
    whole, _, frac = f"{abs(d):f}".partition(".")
    head, tail = whole[:-3], whole[-3:]
    groups: List[str] = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return f"{sign}{','.join(groups + [tail]) if groups else tail}.{frac}"


def ist_text(dt: Optional[datetime], with_time: bool = True) -> str:
    if dt is None:
        return ""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST).strftime("%d-%m-%Y %H:%M IST" if with_time else "%d-%m-%Y")


def safe_filename(name: str, ext: str) -> str:
    base = re.sub(r"[^A-Za-z0-9 ._-]", "", name or "").strip(" .") or "report"
    return f"{base[:80]}.{ext}"


# ------------------------------------------------------------------ the table
@dataclass
class ReportTable:
    title: str
    headers: List[str]
    rows: List[List[Any]]                       # already masked / formatted display values
    filters: Dict[str, str] = field(default_factory=dict)        # printed on the report (date range etc.)
    totals: List[List[Any]] = field(default_factory=list)        # label / value rows printed under the table
    generated_at: Optional[datetime] = None
    notes: List[str] = field(default_factory=list)

    def stamp(self) -> str:
        return ist_text(self.generated_at or datetime.now(timezone.utc))

    def filter_line(self) -> str:
        return "; ".join(f"{k}: {v}" for k, v in self.filters.items())


def render(fmt: str, t: ReportTable) -> bytes:
    if fmt == "csv":
        return _csv(t)
    if fmt == "xlsx":
        return _xlsx(t)
    if fmt == "pdf":
        return _pdf(t)
    if fmt == "html":
        return _html(t).encode("utf-8")
    raise ValueError(f"Unsupported export format: {fmt}")


def _csv(t: ReportTable) -> bytes:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow([safe_cell(t.title)])
    w.writerow([safe_cell(f"Generated {t.stamp()}" + (f" | {t.filter_line()}" if t.filters else ""))])
    w.writerow([])
    w.writerow([safe_cell(h) for h in t.headers])
    if t.rows:
        w.writerows([[safe_cell(c) for c in r] for r in t.rows])
    else:
        w.writerow([NO_RECORDS])
    for tr in t.totals:
        w.writerow([safe_cell(c) for c in tr])
    for note in t.notes:
        w.writerow([safe_cell(f"Note: {note}")])
    return ("\ufeff" + buf.getvalue()).encode("utf-8")          # BOM: Excel reads UTF-8 / Tamil names correctly


def _xlsx(t: ReportTable) -> bytes:
    from openpyxl import Workbook
    from openpyxl.cell.cell import TYPE_STRING
    wb = Workbook()
    ws = wb.active
    ws.title = re.sub(r"[\[\]:*?/\\]", "", t.title)[:31] or "Report"

    def put(row: List[Any]) -> None:
        ws.append([safe_cell(c) for c in row])

    put([t.title])
    put([f"Generated {t.stamp()}" + (f" | {t.filter_line()}" if t.filters else "")])
    ws.append([])
    put(t.headers)
    if t.rows:
        for r in t.rows:
            put(r)
    else:
        ws.append([NO_RECORDS])
    for tr in t.totals:
        put(tr)
    # Belt and braces: force every cell to be a string cell so nothing is ever evaluated as a formula.
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value, str):
                c.data_type = TYPE_STRING
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


def _pdf(t: ReportTable) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    from xml.sax.saxutils import escape

    out = io.BytesIO()
    doc = SimpleDocTemplate(out, pagesize=landscape(A4), leftMargin=24, rightMargin=24, topMargin=24, bottomMargin=24,
                            title=t.title)
    st = getSampleStyleSheet()
    cell = st["Normal"].clone("cell", fontSize=7, leading=9)
    para = lambda v: Paragraph(escape(str(v if v is not None else "")), cell)           # noqa: E731
    body = [[para(h) for h in t.headers]] + ([[para(c) for c in r] for r in t.rows] or [[para(NO_RECORDS)]])
    tbl = Table(body, repeatRows=1)
    tbl.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1f2937")),
                             ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                             ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
                             ("VALIGN", (0, 0), (-1, -1), "TOP"),
                             ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f3f4f6")])]))
    flow: list = [Paragraph(escape(t.title), st["Title"]),
                  Paragraph(escape(f"Generated {t.stamp()}" + (f" | {t.filter_line()}" if t.filters else "")), st["Normal"])]
    for n in t.notes:
        flow.append(Paragraph(escape(n), st["Normal"]))
    flow += [Spacer(1, 8), tbl]
    if t.totals:
        flow.append(Spacer(1, 8))
        tt = Table([[para(c) for c in r] for r in t.totals])
        tt.setStyle(TableStyle([("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold")]))
        flow.append(tt)
    doc.build(flow)
    return out.getvalue()


def _html(t: ReportTable) -> str:
    e = html.escape
    head = "".join(f"<th>{e(str(h))}</th>" for h in t.headers)
    if t.rows:
        body = "".join("<tr>" + "".join(f"<td>{e(str(c if c is not None else ''))}</td>" for c in r) + "</tr>" for r in t.rows)
    else:
        body = f'<tr><td colspan="{max(len(t.headers), 1)}">{NO_RECORDS}</td></tr>'
    tot = "".join("<tr>" + "".join(f"<th>{e(str(c))}</th>" for c in r) + "</tr>" for r in t.totals)
    notes = "".join(f"<p>{e(n)}</p>" for n in t.notes)
    return (
        "<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"robots\" content=\"noindex\">"
        f"<title>{e(t.title)}</title><style>body{{font:12px Arial,sans-serif;margin:16px}}"
        "table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:3px 5px;text-align:left;vertical-align:top}"
        "thead th{background:#1f2937;color:#fff}@media print{@page{size:A4 landscape;margin:10mm}}</style></head><body>"
        f"<h2>{e(t.title)}</h2><p>Generated {e(t.stamp())}" + (f" | {e(t.filter_line())}" if t.filters else "") + "</p>"
        f"{notes}<table><thead><tr>{head}</tr></thead><tbody>{body}</tbody><tfoot>{tot}</tfoot></table></body></html>"
    )
