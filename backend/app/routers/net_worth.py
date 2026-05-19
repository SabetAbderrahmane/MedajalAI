from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import NetWorthItem, User
from app.routers.common import net_worth_item_payload
from app.schemas.net_worth import NetWorthIn
from app.services.finance_math import calculate_net_worth

router = APIRouter(tags=["net-worth"])


@router.get("/net-worth")
@router.get("/networth")
def list_net_worth(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.scalars(select(NetWorthItem).where(NetWorthItem.user_id == user.id).order_by(NetWorthItem.item_type, NetWorthItem.created_at.desc())).all()
    return [net_worth_item_payload(item) for item in items]


@router.post("/net-worth")
def create_net_worth(payload: NetWorthIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = NetWorthItem(user_id=user.id, item_name=payload.resolved_name, item_type=payload.resolved_type, value_amount=payload.resolved_value, recorded_date=payload.recorded_date or date.today())
    db.add(item)
    db.commit()
    db.refresh(item)
    return net_worth_item_payload(item)


@router.put("/net-worth/{item_id}")
def update_net_worth(item_id: str, payload: NetWorthIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.scalar(select(NetWorthItem).where(NetWorthItem.id == item_id, NetWorthItem.user_id == user.id))
    if not item:
        raise HTTPException(status_code=404, detail="Net worth item not found")
    item.item_name = payload.resolved_name
    item.item_type = payload.resolved_type
    item.value_amount = payload.resolved_value
    item.recorded_date = payload.recorded_date or item.recorded_date
    db.commit()
    db.refresh(item)
    return net_worth_item_payload(item)


@router.delete("/net-worth/{item_id}")
def delete_net_worth(item_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.scalar(select(NetWorthItem).where(NetWorthItem.id == item_id, NetWorthItem.user_id == user.id))
    if not item:
        raise HTTPException(status_code=404, detail="Net worth item not found")
    db.delete(item)
    db.commit()
    return {"success": True}
