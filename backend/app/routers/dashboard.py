from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import Bill, BillPayment, Budget, Debt, FinancialGoal, NetWorthItem, Transaction, User
from app.routers.common import budget_map_payload, budget_payload, goal_payload
from app.schemas.transaction import transaction_payload
from app.services.analytics import build_analytics
from app.services.finance_math import calculate_balance, calculate_budget_usage, calculate_category_breakdown, calculate_monthly_totals, calculate_net_worth, calculate_savings_rate, calculate_total_expenses, calculate_total_income
from app.services.forecasting import generate_forecast
from app.services.recommendation_engine import generate_recommendations

router = APIRouter(tags=["dashboard"])


def load_finance(db: Session, user_id: str) -> dict:
    return {
        "transactions": db.scalars(select(Transaction).where(Transaction.user_id == user_id).order_by(Transaction.transaction_date.desc(), Transaction.created_at.desc())).all(),
        "budgets": db.scalars(select(Budget).where(Budget.user_id == user_id)).all(),
        "goals": db.scalars(select(FinancialGoal).where(FinancialGoal.user_id == user_id)).all(),
        "bills": db.scalars(select(Bill).where(Bill.user_id == user_id)).all(),
        "bill_payments": db.scalars(select(BillPayment).where(BillPayment.user_id == user_id)).all(),
        "debts": db.scalars(select(Debt).where(Debt.user_id == user_id)).all(),
        "net_worth_items": db.scalars(select(NetWorthItem).where(NetWorthItem.user_id == user_id)).all(),
    }


def dashboard_payload(data: dict) -> dict:
    transactions = data["transactions"]
    budgets = data["budgets"]
    income = calculate_total_income(transactions)
    expenses = calculate_total_expenses(transactions)
    balance = calculate_balance(transactions)
    savings_rate = calculate_savings_rate(income, expenses)
    category_breakdown = calculate_category_breakdown(transactions)
    budget_progress = [budget_payload(budget, transactions) for budget in budgets]
    monthly_trend = calculate_monthly_totals(transactions)
    forecast = generate_forecast(transactions, bills=data["bills"], debts=data["debts"])
    recs = generate_recommendations(transactions, budgets, data["bills"], data["bill_payments"], data["debts"])
    payload = {
        "total_income": income,
        "totalIncome": income,
        "total_expenses": expenses,
        "totalExpenses": expenses,
        "balance": balance,
        "savings_rate": savings_rate,
        "savingsRate": savings_rate,
        "recent_transactions": [transaction_payload(t) for t in transactions[:5]],
        "recentTransactions": [transaction_payload(t) for t in transactions[:5]],
        "category_breakdown": category_breakdown,
        "categoryBreakdown": category_breakdown,
        "budget_progress": budget_progress,
        "budgetProgress": budget_progress,
        "monthly_trend": monthly_trend,
        "monthlyTrend": monthly_trend,
        "forecast_summary": forecast,
        "recommendations_preview": recs[:3],
        **calculate_net_worth(data["net_worth_items"]),
    }
    return payload


@router.get("/data")
def legacy_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = load_finance(db, user.id)
    return {
        "transactions": [transaction_payload(t) for t in data["transactions"]],
        "goals": [goal_payload(g) for g in data["goals"]],
        "budgets": budget_map_payload(data["budgets"], data["transactions"]),
        "resources": [],
        "stats": dashboard_payload(data),
    }


@router.get("/dashboard")
@router.get("/dashboard/summary")
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return dashboard_payload(load_finance(db, user.id))


@router.get("/analytics")
@router.get("/analytics/spending")
def analytics(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = load_finance(db, user.id)
    return build_analytics(data["transactions"], data["budgets"])


@router.get("/notifications")
def notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = load_finance(db, user.id)
    recs = generate_recommendations(data["transactions"], data["budgets"], data["bills"], data["bill_payments"], data["debts"])
    items = []
    for rec in recs:
        if rec["recommendation_type"] == "healthy-finance":
            continue
        action = "/analytics"
        if "budget" in rec["recommendation_type"]:
            action = "/budgets"
        elif "bill" in rec["recommendation_type"]:
            action = "/bills"
        elif "debt" in rec["recommendation_type"]:
            action = "/debts"
        n_type = "urgent" if rec["severity"] == "critical" else ("warning" if rec["severity"] == "warning" else "info")
        items.append({
            "id": rec["id"],
            "type": n_type,
            "category": rec["recommendation_type"],
            "title": rec["title"],
            "message": rec["message"],
            "action": action,
            "read": False,
            "created_at": rec["generated_at"],
        })
    return items
