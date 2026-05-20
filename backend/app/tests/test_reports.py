from datetime import date
from pathlib import Path
from types import SimpleNamespace

from app.services.report_generator import generate_pdf_report


def test_generate_pdf_report_creates_substantial_pdf_with_expected_sections():
    output_dir = Path("app/tests/.tmp_reports")
    output_dir.mkdir(exist_ok=True)
    path = output_dir / "medajal-report.pdf"
    user = SimpleNamespace(full_name="Test User", email="test@example.com")
    report = {
        "period_start": "2026-05-01",
        "period_end": "2026-05-31",
        "generated_at": date.today().isoformat(),
        "summary": {
            "total_income": 3200,
            "total_expenses": 1800,
            "balance": 1400,
            "savings_rate": 43.75,
        },
        "category_breakdown": [
            {"category": "Food", "amount": 600, "percent": 33.33},
            {"category": "Transport", "amount": 250, "percent": 13.89},
        ],
        "budget_performance": [
            {"category": "Food", "limit_amount": 700, "spent": 600, "remaining": 100, "usage_percent": 85.71, "period_start": "2026-05-01", "period_end": "2026-05-31"},
        ],
        "recommendations": [
            {"title": "Food budget is near its limit", "severity": "warning", "message": "You have used 86% of your Food budget before the period ends."},
        ],
        "forecast": {
            "model_type": "hybrid_pretrained_calendar_aware_forecast",
            "predicted_expense": 1900,
            "trend_direction": "stable",
            "uncertainty_note": "Forecasts are decision-support estimates.",
        },
    }

    try:
        generate_pdf_report(str(path), user, report)

        content = path.read_bytes()
        assert path.exists()
        assert content.startswith(b"%PDF")
        assert path.stat().st_size > 5 * 1024
        for expected in [b"Summary", b"Category Breakdown", b"Budget Performance", b"Recommendations", b"Forecast"]:
            assert expected in content
    finally:
        if path.exists():
            path.unlink()
