from datetime import date as dt_date
from decimal import Decimal
from pydantic import BaseModel, Field, field_validator


class NetWorthIn(BaseModel):
    item_name: str | None = None
    label: str | None = None
    item_type: str | None = None
    type: str | None = None
    value_amount: Decimal | None = Field(default=None, gt=0)
    amount: Decimal | None = Field(default=None, gt=0)
    recorded_date: dt_date | None = None

    @property
    def resolved_name(self) -> str:
        return (self.item_name or self.label or "").strip()

    @property
    def resolved_type(self) -> str:
        value = self.item_type or self.type
        if value not in {"asset", "liability"}:
            raise ValueError("item type must be asset or liability")
        return value

    @property
    def resolved_value(self) -> Decimal:
        value = self.value_amount or self.amount
        if value is None:
            raise ValueError("value amount is required")
        return value
