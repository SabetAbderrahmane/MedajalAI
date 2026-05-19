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


def generate_pdf_report(path: str, user, report: dict) -> str:
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas
    except ModuleNotFoundError:
        return generate_basic_pdf(path, user, report)

    os.makedirs(os.path.dirname(path), exist_ok=True)
    c = canvas.Canvas(path, pagesize=letter)
    width, height = letter
    y = height - 50
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, y, "Medajal AI Financial Report")
    y -= 24
    c.setFont("Helvetica", 10)
    c.drawString(50, y, f"User: {user.full_name} ({user.email})")
    y -= 16
    c.drawString(50, y, f"Period: {report['period_start']} to {report['period_end']}")
    y -= 28
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, "Summary")
    y -= 18
    c.setFont("Helvetica", 10)
    for key, value in report["summary"].items():
        c.drawString(60, y, f"{key.replace('_', ' ').title()}: {value}")
        y -= 14
    y -= 10
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, "Top Categories")
    y -= 18
    c.setFont("Helvetica", 10)
    for item in report.get("category_breakdown", [])[:5]:
        c.drawString(60, y, f"{item.get('category')}: ${item.get('amount', 0):.2f} ({item.get('percent', 0):.1f}%)")
        y -= 14
    y -= 10
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, "Recommendations")
    y -= 18
    c.setFont("Helvetica", 10)
    for item in report.get("recommendations", [])[:5]:
        c.drawString(60, y, f"- {item.get('title')}: {item.get('severity')}")
        y -= 14
    y -= 10
    forecast = report.get("forecast") or {}
    c.drawString(50, y, f"Forecast: {forecast.get('message', 'No forecast available')}")
    y -= 30
    c.setFont("Helvetica-Oblique", 9)
    c.drawString(50, y, "Limitation: This report is educational and not professional financial advice.")
    c.save()
    return path


def _pdf_escape(text: str) -> str:
    return str(text).replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def generate_basic_pdf(path: str, user, report: dict) -> str:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    lines = [
        "Medajal AI Financial Report",
        f"User: {user.full_name} ({user.email})",
        f"Period: {report['period_start']} to {report['period_end']}",
        f"Income: {report['summary'].get('total_income')}",
        f"Expenses: {report['summary'].get('total_expenses')}",
        f"Balance: {report['summary'].get('balance')}",
        f"Savings Rate: {report['summary'].get('savings_rate')}%",
        "Limitation: This report is educational and not professional financial advice.",
    ]
    stream = "BT /F1 12 Tf 50 750 Td " + " T* ".join(f"({_pdf_escape(line)}) Tj" for line in lines) + " ET"
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        f"<< /Length {len(stream.encode('latin-1', 'replace'))} >>\nstream\n{stream}\nendstream",
    ]
    pdf = "%PDF-1.4\n"
    offsets = [0]
    for i, obj in enumerate(objects, start=1):
        offsets.append(len(pdf.encode("latin-1")))
        pdf += f"{i} 0 obj\n{obj}\nendobj\n"
    xref = len(pdf.encode("latin-1"))
    pdf += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n"
    for offset in offsets[1:]:
        pdf += f"{offset:010d} 00000 n \n"
    pdf += f"trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n"
    with open(path, "wb") as handle:
        handle.write(pdf.encode("latin-1", "replace"))
    return path
