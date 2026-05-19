from datetime import date as dt_date
from decimal import Decimal
from pydantic import BaseModel, Field


class DebtIn(BaseModel):
    creditor_name: str | None = None
    title: str | None = None
    total_amount: Decimal | None = Field(default=None, gt=0)
    total: Decimal | None = Field(default=None, gt=0)
    remaining_amount: Decimal | None = Field(default=None, ge=0)
    remaining: Decimal | None = Field(default=None, ge=0)
    interest_rate: Decimal = Field(default=0, ge=0)
    minimum_payment: Decimal | None = Field(default=None, ge=0)
    min_payment: Decimal | None = Field(default=None, ge=0)
    due_date: dt_date | None = None

    @property
    def resolved_name(self) -> str:
        return (self.creditor_name or self.title or "").strip()

    @property
    def resolved_total(self) -> Decimal:
        value = self.total_amount or self.total
        if value is None:
            raise ValueError("total amount is required")
        return value

    @property
    def resolved_remaining(self) -> Decimal:
        return self.remaining_amount if self.remaining_amount is not None else (self.remaining if self.remaining is not None else self.resolved_total)

    @property
    def resolved_minimum(self) -> Decimal:
        return self.minimum_payment if self.minimum_payment is not None else (self.min_payment or Decimal("0"))


class DebtPaymentIn(BaseModel):
    amount: Decimal = Field(gt=0)
    payment_date: dt_date | None = None
