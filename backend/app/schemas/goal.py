from datetime import date as dt_date
from decimal import Decimal
from pydantic import BaseModel, Field


class GoalIn(BaseModel):
    title: str
    target_amount: Decimal | None = Field(default=None, gt=0)
    target: Decimal | None = Field(default=None, gt=0)
    current_amount: Decimal | None = Field(default=0, ge=0)
    current: Decimal | None = Field(default=None, ge=0)
    target_date: dt_date | None = None
    status: str = "active"

    @property
    def resolved_target(self) -> Decimal:
        value = self.target_amount or self.target
        if value is None:
            raise ValueError("target amount is required")
        return value

    @property
    def resolved_current(self) -> Decimal:
        return self.current_amount if self.current_amount is not None else (self.current or Decimal("0"))


class GoalContributionIn(BaseModel):
    amount: Decimal = Field(gt=0)
