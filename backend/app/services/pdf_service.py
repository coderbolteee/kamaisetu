import io
from pathlib import Path
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

EXACT_DISCLAIMER = (
    "This report is generated from user-submitted earnings information and expense records. "
    "It is a self-reported financial summary and is not an independently verified salary slip, "
    "bank statement or income certificate."
)

_FONT_CANDIDATES = [
    Path(__file__).resolve().parent.parent / "assets" / "fonts" / "NotoSansDevanagari-Regular.ttf",
    Path("C:/Windows/Fonts/Nirmala.ttc"),
    Path("C:/Windows/Fonts/Nirmala.ttf"),
    Path("C:/Windows/Fonts/NirmalaS.ttf"),
    Path("C:/Windows/Fonts/mangal.ttf"),
    Path("/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf"),
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
]


def _resolve_font() -> tuple[str, bool]:
    """Register an embedded TrueType font supporting ₹ and Devanagari if available."""
    for candidate in _FONT_CANDIDATES:
        if candidate.exists():
            try:
                font_name = "KamaiSetuUnicode"
                if font_name not in pdfmetrics.getRegisteredFontNames():
                    if candidate.suffix.lower() == ".ttc":
                        pdfmetrics.registerFont(TTFont(font_name, str(candidate), subfontIndex=0))
                    else:
                        pdfmetrics.registerFont(TTFont(font_name, str(candidate)))
                return font_name, True
            except Exception:
                continue
    return "Helvetica", False


def _fmt_inr(paise: int, use_rupee_symbol: bool) -> str:
    rupees = paise / 100
    sign = "-" if rupees < 0 else ""
    prefix = "₹" if use_rupee_symbol else "Rs. "
    return f"{sign}{prefix}{abs(rupees):,.2f}"


def generate_monthly_pdf(report_data: dict[str, Any]) -> bytes:
    """Render a professional ReportLab monthly financial summary PDF."""
    font_name, unicode_ok = _resolve_font()
    buf = io.BytesIO()

    def _draw_chrome(canvas, doc):
        canvas.saveState()
        if report_data.get("includes_demo"):
            canvas.setFont("Helvetica-Bold", 42)
            canvas.setFillColor(colors.Color(0.9, 0.22, 0.27, alpha=0.14))
            canvas.translate(A4[0] / 2, A4[1] / 2)
            canvas.rotate(35)
            canvas.drawCentredString(0, 0, "DEMO DATA INCLUDED")
        canvas.restoreState()

    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "KS_Title",
        parent=styles["Heading1"],
        fontName=font_name,
        fontSize=18,
        textColor=colors.HexColor("#14213D"),
        spaceAfter=4,
    )
    sub_style = ParagraphStyle(
        "KS_Sub",
        parent=styles["Normal"],
        fontName=font_name,
        fontSize=10,
        textColor=colors.HexColor("#20C997"),
        spaceAfter=12,
    )
    body_style = ParagraphStyle(
        "KS_Body",
        parent=styles["Normal"],
        fontName=font_name,
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#14213D"),
    )
    disc_style = ParagraphStyle(
        "KS_Disc",
        parent=styles["Normal"],
        fontName=font_name,
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#555555"),
    )

    story: list[Any] = []
    brand_title = (
        "KamaiSetu (कमाईसेतु) — Monthly Financial Summary"
        if unicode_ok
        else "KamaiSetu — Monthly Financial Summary"
    )
    story.append(Paragraph(brand_title, title_style))
    story.append(Paragraph("Har Kamai Ka Asli Hisaab.", sub_style))

    rider_name = report_data.get("rider_name") or "Delivery Partner"
    period = report_data["report_month"]
    story.append(
        Paragraph(
            f"<b>Rider:</b> {rider_name} &nbsp;&nbsp;|&nbsp;&nbsp; <b>Period:</b> {period}",
            body_style,
        )
    )
    story.append(Spacer(1, 10))

    summary = report_data["summary"]
    rows = [
        ["Metric", "Amount"],
        ["Total Gross Earnings", _fmt_inr(summary["gross_paise"], unicode_ok)],
        ["Incentives (included in gross)", _fmt_inr(report_data.get("incentives_paise", 0), unicode_ok)],
        ["Bonuses (included in gross)", _fmt_inr(report_data.get("bonuses_paise", 0), unicode_ok)],
        ["Fuel / EV Charging", _fmt_inr(summary["energy_paise"], unicode_ok)],
        ["Maintenance", _fmt_inr(summary["maintenance_paise"], unicode_ok)],
        ["Mobile Data", _fmt_inr(summary["data_paise"], unicode_ok)],
        ["Other Operating Expenses", _fmt_inr(summary["other_expenses_paise"], unicode_ok)],
        ["Total Operating Expenses", _fmt_inr(summary["total_expenses_paise"], unicode_ok)],
        ["Estimated Operating Profit", _fmt_inr(summary["operating_profit_paise"], unicode_ok)],
        [
            "Average Net Hourly Income",
            f"{_fmt_inr(summary['net_hourly_paise'], unicode_ok)}/hr"
            if summary["net_hourly_paise"] is not None
            else "—",
        ],
        ["Total Working Hours", f"{round(report_data.get('online_minutes', 0) / 60.0, 1)} hrs"],
    ]

    table = Table(rows, colWidths=[105 * mm, 65 * mm])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14213D")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, -1), font_name),
                ("FONTSIZE", (0, 0), (-1, -1), 9.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("BACKGROUND", (0, 9), (-1, 9), colors.HexColor("#E6FCF5")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(table)
    story.append(Spacer(1, 14))

    # Platform-wise breakdown
    platform_totals: dict[str, int] = report_data.get("platform_totals", {})
    if platform_totals:
        p_rows = [["Platform", "Gross Earnings"]]
        for slug, paise in platform_totals.items():
            p_rows.append([slug.capitalize(), _fmt_inr(paise, unicode_ok)])
        p_table = Table(p_rows, colWidths=[105 * mm, 65 * mm])
        p_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#20C997")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#14213D")),
                    ("FONTNAME", (0, 0), (-1, -1), font_name),
                    ("FONTSIZE", (0, 0), (-1, -1), 9.5),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(p_table)
        story.append(Spacer(1, 14))

    story.append(Paragraph(EXACT_DISCLAIMER, disc_style))
    doc.build(story, onFirstPage=_draw_chrome, onLaterPages=_draw_chrome)
    return buf.getvalue()
