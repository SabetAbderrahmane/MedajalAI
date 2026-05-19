from datetime import date
from decimal import Decimal
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models import BillPayment, Transaction
from app.services.finance_math import calculate_budget_usage


def dec(value) -> Decimal:
    return Decimal(str(value or 0))


def budget_payload(budget, transactions) -> dict:
    usage = calculate_budget_usage(budget, transactions)
    return {
        "id": budget.id,
        "category": budget.category,
        "limit_amount": float(budget.limit_amount),
        "limitAmount": float(budget.limit_amount),
        "amount": float(budget.limit_amount),
        "period": budget.period,
        "alert": float(budget.alert),
        "start_date": budget.start_date.isoformat() if budget.start_date else None,
        "end_date": budget.end_date.isoformat() if budget.end_date else None,
        **usage,
    }


def budget_map_payload(budgets, transactions) -> dict:
    return {budget.category: budget_payload(budget, transactions) for budget in budgets}


def goal_payload(goal) -> dict:
    progress = float(goal.current_amount / goal.target_amount * 100) if goal.target_amount else 0
    return {
        "id": goal.id,
        "title": goal.title,
        "target_amount": float(goal.target_amount),
        "targetAmount": float(goal.target_amount),
        "target": float(goal.target_amount),
        "current_amount": float(goal.current_amount),
        "currentAmount": float(goal.current_amount),
        "current": float(goal.current_amount),
        "target_date": goal.target_date.isoformat() if goal.target_date else None,
        "status": goal.status,
        "progress_percent": round(progress, 2),
        "progressPercent": round(progress, 2),
    }


def bill_payload(bill, paid: bool | None = None) -> dict:
    if paid is None:
        paid = False
    return {
        "id": bill.id,
        "name": bill.name,
        "title": bill.name,
        "amount": float(bill.amount),
        "due_day": bill.due_day,
        "category": bill.category,
        "is_active": bill.is_active,
        "is_paid": 1 if paid else 0,
        "paid_this_month": paid,
    }


def debt_payload(debt) -> dict:
    progress = float((debt.total_amount - debt.remaining_amount) / debt.total_amount * 100) if debt.total_amount else 0
    return {
        "id": debt.id,
        "creditor_name": debt.creditor_name,
        "title": debt.creditor_name,
        "total_amount": float(debt.total_amount),
        "total": float(debt.total_amount),
        "remaining_amount": float(debt.remaining_amount),
        "remaining": float(debt.remaining_amount),
        "interest_rate": float(debt.interest_rate),
        "minimum_payment": float(debt.minimum_payment),
        "min_payment": float(debt.minimum_payment),
        "due_date": debt.due_date.isoformat() if debt.due_date else None,
        "progress_percent": round(progress, 2),
    }


def net_worth_item_payload(item) -> dict:
    return {
        "id": item.id,
        "item_name": item.item_name,
        "label": item.item_name,
        "item_type": item.item_type,
        "type": item.item_type,
        "value_amount": float(item.value_amount),
        "amount": float(item.value_amount),
        "recorded_date": item.recorded_date.isoformat(),
    }


def paid_bill_ids_this_month(db: Session, user_id: str, today: date | None = None) -> set[str]:
    today = today or date.today()
    rows = db.scalars(select(BillPayment).where(BillPayment.user_id == user_id, BillPayment.paid_month == today.month, BillPayment.paid_year == today.year)).all()
    return {row.bill_id for row in rows}
