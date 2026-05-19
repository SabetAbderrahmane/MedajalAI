from datetime import date as dt_date, datetime
from decimal import Decimal
from pydantic import BaseModel, Field, field_validator


def parse_date(value):
    if value is None or isinstance(value, dt_date):
        return value
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return None
        if raw.endswith("Z"):
            raw = raw[:-1] + "+00:00"
        try:
            return datetime.fromisoformat(raw).date()
        except ValueError:
            return dt_date.fromisoformat(value[:10])
    return value


class TransactionIn(BaseModel):
    type: str | None = None
    category: str | None = None
    amount: Decimal = Field(gt=0)
    description: str | None = None
    note: str | None = None
    merchant: str | None = None
    title: str | None = None
    date: dt_date | None = None
    transaction_date: dt_date | None = None

    @field_validator("type")
    @classmethod
    def valid_type(cls, value: str | None) -> str | None:
        if value is not None and value not in {"income", "expense"}:
            raise ValueError("type must be income or expense")
        return value

    @field_validator("date", "transaction_date", mode="before")
    @classmethod
    def valid_date(cls, value):
        return parse_date(value)


def transaction_payload(t) -> dict:
    description = t.description or ""
    merchant = t.merchant or description or t.category
    return {
        "id": t.id,
        "type": t.type,
        "category": t.category,
        "amount": float(t.amount),
        "description": description,
        "note": description,
        "merchant": merchant,
        "title": merchant,
        "date": t.transaction_date.isoformat(),
        "transaction_date": t.transaction_date.isoformat(),
        "created_at": t.created_at.isoformat() if t.created_at else None,
    }
