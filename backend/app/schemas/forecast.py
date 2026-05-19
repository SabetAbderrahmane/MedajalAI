from pydantic import BaseModel


class ForecastResponse(BaseModel):
    status: str
    model_type: str
    predicted_expense: float | None = None
