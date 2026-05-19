from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import Forecast, User
from app.routers.dashboard import load_finance
from app.services.forecasting import generate_forecast

router = APIRouter(tags=["forecasts"])


@router.get("/forecast")
@router.get("/forecasts")
def forecast(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = load_finance(db, user.id)
    result = generate_forecast(data["transactions"], bills=data["bills"], debts=data["debts"])
    model = Forecast(
        user_id=user.id,
        forecast_month=result.get("forecast_month") or 0,
        forecast_year=result.get("forecast_year") or 0,
        predicted_expense=result.get("predicted_expense"),
        model_type=result.get("model_type", "calendar_aware_random_forest"),
        status=result["status"],
        details=result,
    )
    db.add(model)
    db.commit()
    return result
