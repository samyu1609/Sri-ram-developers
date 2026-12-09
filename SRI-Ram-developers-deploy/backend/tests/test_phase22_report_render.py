"""Phase 22 part 2 - pure report rendering (no database, no web framework: runs anywhere openpyxl + reportlab exist)."""
import io
from datetime import datetime, timezone
from decimal import Decimal

from backend.app.services import report_render as rr


def table(rows=None, **kw):
    return rr.ReportTable(title="Collections", headers=["Name", "Amount"], rows=rows if rows is not None else [["A", "1.00"]],
                          filters={"Range": "01-11-2026 to 30-11-2026 (IST)"}, totals=[["Total", "1.00"]],
                          generated_at=datetime(2026, 12, 6, 6, 30, tzinfo=timezone.utc), **kw)


def test_masking_rules():
    assert rr.mask_mobile("+91 98765 43210") == "XXXXXXXX3210"
    assert rr.mask_aadhaar("1234 5678 9012") == "XXXX XXXX 9012"
    assert rr.mask_pan("ABCDE1234F") == "ABCDE****F"
    assert rr.mask_account("123456789012") == "********9012"
    assert rr.mask_mobile(None) == rr.mask_pan("") == rr.mask_account(None) == ""


def test_formula_cells_are_text_in_csv_and_xlsx():                                                  # E7
    evil = '=HYPERLINK("http://x","click")'
    t = table(rows=[[evil, "+1"], ["-2", "@SUM(A1)"]])
    assert rr.safe_cell(evil).startswith("'=")
    csv_text = rr.render("csv", t).decode("utf-8-sig")
    assert "\n=HYPERLINK" not in csv_text and "'=HYPERLINK" in csv_text
    from openpyxl import load_workbook
    ws = load_workbook(io.BytesIO(rr.render("xlsx", t))).active
    for row in ws.iter_rows():
        for c in row:
            assert c.data_type != "f", c.coordinate           # nothing is a formula


def test_indian_money_grouping_from_decimal():
    assert rr.inr(Decimal("1234567.5")) == "12,34,567.50"
    assert rr.inr(Decimal("999")) == "999.00"
    assert rr.inr(Decimal("100000")) == "1,00,000.00"
    assert rr.inr(Decimal("-12345.678")) == "-12,345.68"
    assert rr.inr(None) == "0.00"


def test_ist_dates_and_filename():                                                                   # E12
    assert rr.ist_text(datetime(2026, 12, 6, 18, 31, tzinfo=timezone.utc)) == "07-12-2026 00:01 IST"   # crosses IST midnight
    assert rr.safe_filename('../../etc/passwd<>:"|?*.xlsx', "csv") == "etcpasswd.xlsx.csv"
    assert rr.safe_filename("", "pdf") == "report.pdf"
    assert set(rr.safe_filename("Collections 2026-11 (final)!", "xlsx")) <= set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ._-")


def test_all_formats_render_and_show_the_filter_range():                                            # E8
    t = table()
    for fmt in ("csv", "xlsx", "pdf", "html"):
        assert len(rr.render(fmt, t)) > 100
    assert rr.render("pdf", t)[:4] == b"%PDF"
    assert b"01-11-2026 to 30-11-2026 (IST)" in rr.render("html", t)
    assert "01-11-2026" in rr.render("csv", t).decode("utf-8-sig")


def test_empty_result_is_a_valid_file():                                                             # E9
    t = table(rows=[])
    assert "No records" in rr.render("csv", t).decode("utf-8-sig")
    assert b"No records" in rr.render("html", t)
    assert rr.render("pdf", t)[:4] == b"%PDF"
    from openpyxl import load_workbook
    values = [c.value for row in load_workbook(io.BytesIO(rr.render("xlsx", t))).active.iter_rows() for c in row]
    assert "No records" in values


def test_csv_includes_report_notes():
    t = table(rows=[], notes=["Attendance is informational. It has no effect on commission or account status."])
    text = rr.render("csv", t).decode("utf-8-sig")
    assert "no effect on commission" in text


def test_html_is_escaped():
    out = rr.render("html", table(rows=[["<script>alert(1)</script>", "1"]])).decode()
    assert "<script>alert" not in out and "&lt;script&gt;" in out


def test_unknown_format_rejected():
    import pytest
    with pytest.raises(ValueError):
        rr.render("exe", table())


# ---------------------------------------------------------------- meeting schedule rules (also pure)
def test_meeting_schedule_rules():
    import pytest
    from backend.app.services import meeting_schedule as ms
    ist = ms.IST
    one = ms.session_starts(datetime(2026, 12, 10, 18, 0, tzinfo=ist), "NONE", None)
    assert one == [datetime(2026, 12, 10, 12, 30, tzinfo=timezone.utc)]
    weekly = ms.session_starts(datetime(2026, 12, 10, 18, 0), "WEEKLY", datetime(2026, 12, 31, 18, 0))      # naive = IST
    assert len(weekly) == 4 and weekly[1] - weekly[0] == __import__("datetime").timedelta(days=7)
    assert len(ms.session_starts(datetime(2026, 12, 10, 18, 0, tzinfo=ist), "WEEKLY", datetime(2026, 12, 10, 18, 0, tzinfo=ist))) == 1
    for bad in (("NONE", datetime(2027, 1, 1, tzinfo=ist)), ("WEEKLY", None), ("WEEKLY", datetime(2026, 1, 1, tzinfo=ist)),
                ("WEEKLY", datetime(2030, 1, 1, tzinfo=ist)), ("DAILY", None)):
        with pytest.raises(ms.ScheduleError):
            ms.session_starts(datetime(2026, 12, 10, 18, 0, tzinfo=ist), *bad)
    assert not ms.can_mark_attendance(datetime(2026, 12, 7, tzinfo=timezone.utc), datetime(2026, 12, 6, tzinfo=timezone.utc))
    assert ms.can_mark_attendance(datetime(2026, 12, 6, tzinfo=timezone.utc), datetime(2026, 12, 6, tzinfo=timezone.utc))
