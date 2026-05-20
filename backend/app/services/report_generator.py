import os
from datetime import date


def build_report_payload(user, period_start: date, period_end: date, summary: dict, category_breakdown: list[dict], budget_performance: list[dict], recommendations: list[dict], forecast: dict, report_type: str) -> dict:
    return {
        "report_type": report_type,
        "period_start": period_start.isoformat(),
        "period_end": period_end.isoformat(),
        "summary": summary,
        "category_breakdown": category_breakdown,
        "budget_performance": budget_performance,
        "recommendations": recommendations,
        "forecast": forecast,
        "generated_at": date.today().isoformat(),
    }


def _money(value) -> str:
    if value is None:
        return "N/A"
    return f"${float(value):,.2f}"


def _percent(value) -> str:
    if value is None:
        return "N/A"
    return f"{float(value):.1f}%"


def _table(rows, widths, styles):
    from reportlab.platypus import Table, TableStyle

    table = Table(rows, colWidths=widths, repeatRows=1)
    table.setStyle(TableStyle(styles))
    return table


def generate_pdf_report(path: str, user, report: dict) -> str:
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import letter
        from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
        from reportlab.lib.units import inch
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer
    except ModuleNotFoundError as exc:
        raise RuntimeError("ReportLab is required to generate PDF reports. Install the reportlab package and retry.") from exc

    directory = os.path.dirname(path)
    if directory:
        os.makedirs(directory, exist_ok=True)

    styles = getSampleStyleSheet()
    title = styles["Title"]
    heading = styles["Heading2"]
    body = styles["BodyText"]
    small = ParagraphStyle("SmallTableText", parent=styles["BodyText"], fontSize=8, leading=10)

    table_style = [
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E5E7EB")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#111827")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D1D5DB")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F9FAFB")]),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]

    story = [
        Paragraph("Medajal AI Financial Report", title),
        Spacer(1, 0.12 * inch),
        Paragraph(f"User: {getattr(user, 'full_name', '') or 'N/A'} ({getattr(user, 'email', '') or 'N/A'})", body),
        Paragraph(f"Report Period: {report['period_start']} to {report['period_end']}", body),
        Paragraph(f"Generated: {report.get('generated_at')}", body),
        Spacer(1, 0.18 * inch),
        Paragraph("Summary", heading),
    ]

    summary = report.get("summary") or {}
    story.append(_table(
        [
            ["Metric", "Value"],
            ["Total Income", _money(summary.get("total_income"))],
            ["Total Expenses", _money(summary.get("total_expenses"))],
            ["Balance", _money(summary.get("balance"))],
            ["Savings Rate", _percent(summary.get("savings_rate"))],
        ],
        [2.5 * inch, 2.0 * inch],
        table_style,
    ))

    story.extend([Spacer(1, 0.18 * inch), Paragraph("Category Breakdown", heading)])
    category_rows = [["Category", "Amount", "Share"]]
    for item in (report.get("category_breakdown") or []):
        category_rows.append([item.get("category") or item.get("name") or "Uncategorized", _money(item.get("amount") or item.get("value")), _percent(item.get("percent"))])
    if len(category_rows) == 1:
        category_rows.append(["No expenses in this period", "$0.00", "0.0%"])
    story.append(_table(category_rows, [2.4 * inch, 1.5 * inch, 1.2 * inch], table_style))

    story.extend([Spacer(1, 0.18 * inch), Paragraph("Budget Performance", heading)])
    budget_rows = [["Category", "Limit", "Spent", "Remaining", "Used", "Period"]]
    for item in (report.get("budget_performance") or []):
        period = f"{item.get('period_start') or ''} to {item.get('period_end') or ''}".strip()
        budget_rows.append([
            item.get("category") or "Budget",
            _money(item.get("limit_amount") or item.get("limitAmount") or item.get("amount")),
            _money(item.get("spent")),
            _money(item.get("remaining")),
            _percent(item.get("usage_percent") or item.get("usagePercent")),
            period or item.get("period") or "N/A",
        ])
    if len(budget_rows) == 1:
        budget_rows.append(["No budgets configured", "N/A", "N/A", "N/A", "N/A", "N/A"])
    story.append(_table(budget_rows, [1.1 * inch, 0.9 * inch, 0.9 * inch, 0.9 * inch, 0.75 * inch, 1.55 * inch], table_style))

    story.extend([Spacer(1, 0.18 * inch), Paragraph("Recommendations", heading)])
    rec_rows = [["Title", "Severity", "Recommendation"]]
    for item in (report.get("recommendations") or [])[:12]:
        rec_rows.append([
            Paragraph(str(item.get("title") or "Recommendation"), small),
            item.get("severity") or "info",
            Paragraph(str(item.get("message") or ""), small),
        ])
    if len(rec_rows) == 1:
        rec_rows.append(["No recommendations", "info", "No major budget, savings, debt, or bill risks were detected."])
    story.append(_table(rec_rows, [1.6 * inch, 0.8 * inch, 3.6 * inch], table_style))

    forecast = report.get("forecast") or {}
    story.extend([Spacer(1, 0.18 * inch), Paragraph("Forecast", heading)])
    story.append(_table(
        [
            ["Field", "Value"],
            ["Model Type", forecast.get("model_type") or "N/A"],
            ["Predicted Expense", _money(forecast.get("predicted_expense") or forecast.get("predictedExpense"))],
            ["Trend", forecast.get("trend_direction") or "N/A"],
            ["Uncertainty Note", Paragraph(str(forecast.get("uncertainty_note") or "Forecasts are estimates and should be reviewed alongside current records."), small)],
        ],
        [1.5 * inch, 4.5 * inch],
        table_style,
    ))

    story.extend([
        Spacer(1, 0.22 * inch),
        Paragraph("Limitation Note", heading),
        Paragraph("This report is educational decision support for the Medajal AI thesis demo. It is not professional financial advice, and forecasts depend on transaction completeness, category quality, and enough historical data.", body),
    ])

    doc = SimpleDocTemplate(path, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36, pageCompression=0)
    doc.build(story)
    return path
