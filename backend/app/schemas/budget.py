from datetime import date as dt_date
from decimal import Decimal
from pydantic import BaseModel, Field


class BudgetIn(BaseModel):
    category: str
    limit_amount: Decimal | None = Field(default=None, gt=0)
    limitAmount: Decimal | None = Field(default=None, gt=0)
    amount: Decimal | None = Field(default=None, gt=0)
    period: str = "monthly"
    alert: Decimal = 80
    start_date: dt_date | None = None
    end_date: dt_date | None = None

    @property
    def resolved_limit(self) -> Decimal:
        value = self.limit_amount or self.limitAmount or self.amount
        if value is None:
            raise ValueError("budget limit is required")
        return value


class BudgetSpendIn(BaseModel):
    budget_id: str | None = None
    category: str
    amount: Decimal = Field(gt=0)
    date: dt_date | None = None
    description: str | None = None
    note: str | None = None
