from pydantic import BaseModel


class AnalyticsResponse(BaseModel):
    category_breakdown: list[dict]
    monthly_trend: list[dict]
