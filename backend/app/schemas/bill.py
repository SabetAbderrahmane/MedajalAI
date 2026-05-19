from decimal import Decimal
from pydantic import BaseModel, Field


class BillIn(BaseModel):
    name: str | None = None
    title: str | None = None
    amount: Decimal = Field(gt=0)
    due_day: int = Field(ge=1, le=31)
    category: str | None = None
    is_active: bool = True

    @property
    def resolved_name(self) -> str:
        return (self.name or self.title or "").strip()


class BillPayIn(BaseModel):
    paid_month: int | None = Field(default=None, ge=1, le=12)
    paid_year: int | None = None
    is_paid: int | bool | None = None
