from datetime import datetime
from decimal import Decimal
from sqlalchemy import DateTime, ForeignKey, JSON, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from .user import utc_now, uuid_str


class Forecast(Base):
    __tablename__ = "forecasts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    forecast_month: Mapped[int] = mapped_column(Integer, nullable=False)
    forecast_year: Mapped[int] = mapped_column(Integer, nullable=False)
    predicted_expense: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    model_type: Mapped[str] = mapped_column(String(80), default="calendar_aware_random_forest", nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False)
    details: Mapped[dict | None] = mapped_column(JSON)
    generated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
