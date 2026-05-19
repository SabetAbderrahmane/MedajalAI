from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import AIChatMessage, User
from app.routers.dashboard import dashboard_payload, load_finance
from app.schemas.chat import ChatRequest
from app.services.ai_chat import build_summarized_context, chat_reply
from app.services.forecasting import generate_forecast
from app.services.recommendation_engine import generate_recommendations

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("")
async def chat(payload: ChatRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = load_finance(db, user.id)
    dashboard = dashboard_payload(data)
    recs = generate_recommendations(data["transactions"], data["budgets"], data["bills"], data["bill_payments"], data["debts"])
    forecast = generate_forecast(data["transactions"], bills=data["bills"], debts=data["debts"])
    context = build_summarized_context(dashboard, recs, forecast)
    db.add(AIChatMessage(user_id=user.id, sender="user", message=payload.message))
    result = await chat_reply(payload.message, context)
    db.add(AIChatMessage(user_id=user.id, sender="assistant", message=result["reply"]))
    db.commit()
    return result


@router.get("/history")
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(AIChatMessage).where(AIChatMessage.user_id == user.id).order_by(AIChatMessage.created_at.desc()).limit(50)).all()
    return [{"id": row.id, "sender": row.sender, "message": row.message, "created_at": row.created_at.isoformat()} for row in reversed(rows)]
