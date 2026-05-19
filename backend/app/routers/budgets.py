from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import Budget, Transaction, User
from app.routers.common import budget_payload
from app.schemas.budget import BudgetIn, BudgetSpendIn
from app.schemas.transaction import transaction_payload

router = APIRouter(prefix="/budgets", tags=["budgets"])


def user_transactions(db: Session, user_id: str):
    return db.scalars(select(Transaction).where(Transaction.user_id == user_id)).all()


@router.get("")
def list_budgets(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    budgets = db.scalars(select(Budget).where(Budget.user_id == user.id).order_by(Budget.category)).all()
    transactions = user_transactions(db, user.id)
    return [budget_payload(budget, transactions) for budget in budgets]


@router.post("")
def create_budget(payload: BudgetIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    limit = payload.resolved_limit
    budget = db.scalar(select(Budget).where(Budget.user_id == user.id, Budget.category == payload.category))
    if budget:
        budget.limit_amount = limit
        budget.period = payload.period
        budget.alert = payload.alert
        budget.start_date = payload.start_date
        budget.end_date = payload.end_date
    else:
        budget = Budget(user_id=user.id, category=payload.category, limit_amount=limit, period=payload.period, alert=payload.alert, start_date=payload.start_date, end_date=payload.end_date)
        db.add(budget)
    db.commit()
    db.refresh(budget)
    return budget_payload(budget, user_transactions(db, user.id))


@router.put("/{budget_id}")
def update_budget(budget_id: str, payload: BudgetIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    budget = db.scalar(select(Budget).where(Budget.id == budget_id, Budget.user_id == user.id))
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found")
    budget.category = payload.category
    budget.limit_amount = payload.resolved_limit
    budget.period = payload.period
    budget.alert = payload.alert
    budget.start_date = payload.start_date
    budget.end_date = payload.end_date
    db.commit()
    db.refresh(budget)
    return budget_payload(budget, user_transactions(db, user.id))


@router.delete("/{budget_id}")
def delete_budget(budget_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    budget = db.scalar(select(Budget).where(Budget.id == budget_id, Budget.user_id == user.id))
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found")
    db.delete(budget)
    db.commit()
    return {"success": True}


@router.post("/spend")
@router.post("/{budget_id}/spend")
def spend_budget(payload: BudgetSpendIn, budget_id: str | None = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    transaction = Transaction(user_id=user.id, type="expense", category=payload.category, amount=payload.amount, merchant=f"{payload.category} Expense", description=payload.description or payload.note, transaction_date=payload.date or date.today())
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return {"success": True, "transaction": transaction_payload(transaction)}
