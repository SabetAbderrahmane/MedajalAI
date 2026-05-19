from pydantic import BaseModel


class RecommendationResponse(BaseModel):
    id: str
    title: str
    message: str
    severity: str
    evidence: dict | None = None
