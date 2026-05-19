from datetime import date
from decimal import Decimal
from types import SimpleNamespace

from app.services.forecasting import generate_forecast


def tx(year, month, amount, category="Food", day=1, description=None):
    return SimpleNamespace(
        type="expense",
        amount=Decimal(str(amount)),
        category=category,
        merchant=category,
        description=description,
        transaction_date=date(year, month, day),
    )


def month_delta(year: int, month: int, offset: int) -> tuple[int, int]:
    idx = (year * 12 + month - 1) + offset
    return idx // 12, idx % 12 + 1


def monthly_series(start_year: int, start_month: int, values: list[float]):
    transactions = []
    for offset, value in enumerate(values):
        year, month = month_delta(start_year, start_month, offset)
        transactions.append(tx(year, month, value * 0.6, "Food", 2))
        transactions.append(tx(year, month, value * 0.4, "Utilities", 27))
    return transactions


def test_insufficient_history():
    result = generate_forecast([tx(2026, 4, 1000), tx(2026, 5, 1200)], today=date(2026, 5, 19))
    assert result["status"] == "insufficient_data"
    assert result["model_type"] == "calendar_aware_random_forest"
    assert result["predicted_expense"] is None


def test_response_contains_calendar_aware_model_type_and_baselines():
    result = generate_forecast(monthly_series(2026, 3, [1000, 1200, 1400]), today=date(2026, 5, 19))
    assert result["status"] == "ok"
    assert result["model_type"] == "calendar_aware_random_forest"
    assert result["predicted_expense"] > 0
    assert result["baselines"]["last_period_expense"] == 1400
    assert result["baselines"]["moving_average_expense"] == 1200
    assert "month_sin" in result["features_used"]
    assert result["model_details"]["estimator"] in {"RandomForestRegressor", "baseline_fallback"}


def test_seasonal_cyclical_data_lifts_holiday_month_forecast():
    values = []
    for year in [2024, 2025]:
        for month in range(1, 13):
            base = 1000
            if month == 12:
                base = 2200
            values.append(base)
    result = generate_forecast(monthly_series(2024, 1, values), today=date(2025, 11, 19))
    assert result["status"] == "ok"
    assert result["forecast_month"] == 12
    assert result["predicted_expense"] > result["baselines"]["moving_average_expense"]


def test_nonlinear_increase_uses_recent_lag_features():
    result = generate_forecast(monthly_series(2026, 1, [900, 950, 1200, 1700, 2600]), today=date(2026, 5, 19))
    assert result["status"] == "ok"
    assert result["predicted_expense"] > result["baselines"]["moving_average_expense"]
    assert result["trend_direction"] == "increasing"


def test_baseline_behavior_is_returned_for_comparison():
    result = generate_forecast(monthly_series(2026, 1, [1000, 1010, 990, 1005]), today=date(2026, 4, 19))
    assert result["status"] == "ok"
    assert result["baseline_last_period_expense"] == 1005
    assert result["baseline_moving_average_expense"] == result["baselines"]["moving_average_expense"]
    assert abs(result["predicted_expense"] - result["baselines"]["moving_average_expense"]) < 120
