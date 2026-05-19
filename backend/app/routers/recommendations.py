from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import Recommendation, User
from app.routers.dashboard import load_finance
from app.services.recommendation_engine import generate_recommendations

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


@router.get("")
def list_recommendations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = load_finance(db, user.id)
    return generate_recommendations(data["transactions"], data["budgets"], data["bills"], data["bill_payments"], data["debts"])


@router.post("/generate")
def generate_and_store(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    recs = list_recommendations(user, db)
    for rec in recs:
        model = Recommendation(
            user_id=user.id,
            recommendation_type=rec["recommendation_type"],
            title=rec["title"],
            message=rec["message"],
            severity=rec["severity"],
            evidence=rec.get("evidence"),
        )
        db.add(model)
    db.commit()
    return recs
