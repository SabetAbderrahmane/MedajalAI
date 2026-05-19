from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import Bill, BillPayment, User
from app.routers.common import bill_payload, paid_bill_ids_this_month
from app.schemas.bill import BillIn, BillPayIn

router = APIRouter(prefix="/bills", tags=["bills"])


@router.get("")
def list_bills(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    bills = db.scalars(select(Bill).where(Bill.user_id == user.id).order_by(Bill.due_day)).all()
    paid_ids = paid_bill_ids_this_month(db, user.id)
    return [bill_payload(bill, bill.id in paid_ids) for bill in bills]


@router.post("")
def create_bill(payload: BillIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not payload.resolved_name:
        raise HTTPException(status_code=400, detail="Bill name is required")
    bill = Bill(user_id=user.id, name=payload.resolved_name, amount=payload.amount, due_day=payload.due_day, category=payload.category or "Other", is_active=payload.is_active)
    db.add(bill)
    db.commit()
    db.refresh(bill)
    return bill_payload(bill, False)


@router.put("/{bill_id}")
def update_bill(bill_id: str, payload: BillIn | BillPayIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    bill = db.scalar(select(Bill).where(Bill.id == bill_id, Bill.user_id == user.id))
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    if isinstance(payload, BillPayIn):
        if payload.is_paid in {0, False}:
            today = date.today()
            payment = db.scalar(select(BillPayment).where(BillPayment.bill_id == bill.id, BillPayment.user_id == user.id, BillPayment.paid_month == today.month, BillPayment.paid_year == today.year))
            if payment:
                db.delete(payment)
        else:
            pay_bill(bill_id, payload, user, db)
    else:
        bill.name = payload.resolved_name or bill.name
        bill.amount = payload.amount
        bill.due_day = payload.due_day
        bill.category = payload.category
        bill.is_active = payload.is_active
    db.commit()
    return {"success": True}


@router.post("/{bill_id}/pay")
def pay_bill(bill_id: str, payload: BillPayIn | None = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    bill = db.scalar(select(Bill).where(Bill.id == bill_id, Bill.user_id == user.id))
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    today = date.today()
    month = payload.paid_month if payload and payload.paid_month else today.month
    year = payload.paid_year if payload and payload.paid_year else today.year
    existing = db.scalar(select(BillPayment).where(BillPayment.bill_id == bill.id, BillPayment.paid_month == month, BillPayment.paid_year == year))
    if not existing:
        db.add(BillPayment(bill_id=bill.id, user_id=user.id, paid_month=month, paid_year=year))
        db.commit()
    return bill_payload(bill, True)


@router.delete("/{bill_id}")
def delete_bill(bill_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    bill = db.scalar(select(Bill).where(Bill.id == bill_id, Bill.user_id == user.id))
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    db.delete(bill)
    db.commit()
    return {"success": True}
