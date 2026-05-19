from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import Debt, DebtPayment, User
from app.routers.common import debt_payload
from app.schemas.debt import DebtIn, DebtPaymentIn

router = APIRouter(prefix="/debts", tags=["debts"])


@router.get("")
def list_debts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    debts = db.scalars(select(Debt).where(Debt.user_id == user.id).order_by(Debt.created_at.desc())).all()
    return [debt_payload(debt) for debt in debts]


@router.post("")
def create_debt(payload: DebtIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not payload.resolved_name:
        raise HTTPException(status_code=400, detail="Debt name is required")
    if payload.resolved_remaining > payload.resolved_total:
        raise HTTPException(status_code=400, detail="Remaining debt cannot exceed total debt")
    debt = Debt(user_id=user.id, creditor_name=payload.resolved_name, total_amount=payload.resolved_total, remaining_amount=payload.resolved_remaining, interest_rate=payload.interest_rate, minimum_payment=payload.resolved_minimum, due_date=payload.due_date)
    db.add(debt)
    db.commit()
    db.refresh(debt)
    return debt_payload(debt)


@router.put("/{debt_id}")
def update_debt(debt_id: str, payload: DebtIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    debt = db.scalar(select(Debt).where(Debt.id == debt_id, Debt.user_id == user.id))
    if not debt:
        raise HTTPException(status_code=404, detail="Debt not found")
    if payload.remaining is not None or payload.remaining_amount is not None:
        debt.remaining_amount = payload.resolved_remaining
    else:
        debt.creditor_name = payload.resolved_name or debt.creditor_name
        debt.total_amount = payload.resolved_total
        debt.remaining_amount = payload.resolved_remaining
        debt.interest_rate = payload.interest_rate
        debt.minimum_payment = payload.resolved_minimum
        debt.due_date = payload.due_date
    if debt.remaining_amount > debt.total_amount:
        raise HTTPException(status_code=400, detail="Remaining debt cannot exceed total debt")
    db.commit()
    db.refresh(debt)
    return debt_payload(debt)


@router.post("/{debt_id}/payments")
def pay_debt(debt_id: str, payload: DebtPaymentIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    debt = db.scalar(select(Debt).where(Debt.id == debt_id, Debt.user_id == user.id))
    if not debt:
        raise HTTPException(status_code=404, detail="Debt not found")
    debt.remaining_amount = max(debt.remaining_amount - payload.amount, 0)
    db.add(DebtPayment(debt_id=debt.id, user_id=user.id, amount=payload.amount, payment_date=payload.payment_date or date.today()))
    db.commit()
    db.refresh(debt)
    return debt_payload(debt)


@router.delete("/{debt_id}")
def delete_debt(debt_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    debt = db.scalar(select(Debt).where(Debt.id == debt_id, Debt.user_id == user.id))
    if not debt:
        raise HTTPException(status_code=404, detail="Debt not found")
    db.delete(debt)
    db.commit()
    return {"success": True}
