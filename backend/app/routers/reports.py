import calendar
import os
from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import Report, User
from app.routers.common import budget_payload
from app.routers.dashboard import load_finance
from app.services.finance_math import calculate_balance, calculate_category_breakdown, calculate_savings_rate, calculate_total_expenses, calculate_total_income
from app.services.forecasting import generate_forecast
from app.services.recommendation_engine import generate_recommendations
from app.services.report_generator import build_report_payload, generate_pdf_report

router = APIRouter(prefix="/reports", tags=["reports"])


def build_period_report(user: User, db: Session, period_start: date, period_end: date, report_type: str) -> dict:
    if period_end < period_start:
        raise HTTPException(status_code=400, detail="Report period is invalid")
    data = load_finance(db, user.id)
    transactions = [t for t in data["transactions"] if period_start <= t.transaction_date <= period_end]
    income = calculate_total_income(transactions)
    expenses = calculate_total_expenses(transactions)
    summary = {
        "total_income": income,
        "total_expenses": expenses,
        "balance": calculate_balance(transactions),
        "savings_rate": calculate_savings_rate(income, expenses),
    }
    recs = generate_recommendations(data["transactions"], data["budgets"], data["bills"], data["bill_payments"], data["debts"])
    return build_report_payload(
        user,
        period_start,
        period_end,
        summary,
        calculate_category_breakdown(transactions),
        [budget_payload(b, data["transactions"]) for b in data["budgets"]],
        recs,
        generate_forecast(data["transactions"], bills=data["bills"], debts=data["debts"]),
        report_type,
    )


@router.get("/monthly")
def monthly(year: int, month: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if month < 1 or month > 12:
        raise HTTPException(status_code=400, detail="Month must be 1-12")
    start = date(year, month, 1)
    end = date(year, month, calendar.monthrange(year, month)[1])
    return build_period_report(user, db, start, end, "monthly")


@router.get("/weekly")
def weekly(start: date, end: date, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return build_period_report(user, db, start, end, "weekly")


@router.get("/export/pdf")
def export_pdf(year: int, month: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    report = monthly(year, month, user, db)
    settings = get_settings()
    filename = f"medajal-report-{user.id}-{year}-{month:02d}.pdf"
    path = os.path.join(settings.report_output_dir, filename)
    try:
        generate_pdf_report(path, user, report)
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    db.add(Report(user_id=user.id, report_type="monthly", period_start=date.fromisoformat(report["period_start"]), period_end=date.fromisoformat(report["period_end"]), file_path=path, summary=report["summary"]))
    db.commit()
    return FileResponse(path, media_type="application/pdf", filename=filename)
