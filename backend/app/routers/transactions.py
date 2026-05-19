from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import Transaction, User
from app.schemas.transaction import TransactionIn, transaction_payload

router = APIRouter(prefix="/transactions", tags=["transactions"])


def resolve_transaction_type(payload: TransactionIn) -> str:
    if payload.type:
        return payload.type
    return "income" if (payload.category or "").lower() == "income" else "expense"


@router.get("")
def list_transactions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Transaction).where(Transaction.user_id == user.id).order_by(Transaction.transaction_date.desc(), Transaction.created_at.desc())).all()
    return [transaction_payload(row) for row in rows]


@router.post("")
def create_transaction(payload: TransactionIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    t_type = resolve_transaction_type(payload)
    category = payload.category or ("Income" if t_type == "income" else "Uncategorized")
    merchant = payload.merchant or payload.title or payload.description or payload.note or category
    transaction = Transaction(
        user_id=user.id,
        type=t_type,
        category=category,
        amount=payload.amount,
        merchant=merchant,
        description=payload.description or payload.note,
        transaction_date=payload.transaction_date or payload.date or date.today(),
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction_payload(transaction)


@router.put("/{transaction_id}")
def update_transaction(transaction_id: str, payload: TransactionIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    transaction = db.scalar(select(Transaction).where(Transaction.id == transaction_id, Transaction.user_id == user.id))
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    transaction.type = resolve_transaction_type(payload)
    transaction.category = payload.category or transaction.category
    transaction.amount = payload.amount
    transaction.description = payload.description or payload.note
    transaction.merchant = payload.merchant or payload.title or transaction.merchant
    transaction.transaction_date = payload.transaction_date or payload.date or transaction.transaction_date
    db.commit()
    db.refresh(transaction)
    return transaction_payload(transaction)


@router.delete("/{transaction_id}")
def delete_transaction(transaction_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    transaction = db.scalar(select(Transaction).where(Transaction.id == transaction_id, Transaction.user_id == user.id))
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    db.delete(transaction)
    db.commit()
    return {"success": True}
