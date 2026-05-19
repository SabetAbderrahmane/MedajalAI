from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, field_validator


class CamelModel(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


def money(value) -> float:
    if value is None:
        return 0.0
    return float(value)


PositiveDecimal = Decimal


class ErrorResponse(BaseModel):
    error: str
    code: str = "ERROR"
    details: dict = Field(default_factory=dict)
