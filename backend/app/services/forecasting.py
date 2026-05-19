import calendar
import math
from collections import defaultdict
from datetime import date
from decimal import Decimal

try:
    from sklearn.ensemble import RandomForestRegressor
except Exception:  # pragma: no cover - exercised only when dependency is missing.
    RandomForestRegressor = None


MODEL_TYPE = "calendar_aware_random_forest"
MIN_HISTORY_PERIODS = 3
FEATURES_USED = [
    "month",
    "month_sin",
    "month_cos",
    "day_of_week",
    "is_weekend",
    "is_month_start",
    "is_month_end",
    "category_count",
    "dominant_category_code",
    "dominant_category_share",
    "previous_period_expense",
    "rolling_3_period_average",
    "holiday_flag",
    "vacation_flag",
]


def _amount(value) -> Decimal:
    return Decimal(str(value or 0))


def _next_month(year: int, month: int) -> tuple[int, int]:
    if month == 12:
        return year + 1, 1
    return year, month + 1


def _month_key(year: int, month: int) -> str:
    return f"{year:04d}-{month:02d}"


def _category_code(category: str | None) -> float:
    if not category:
        return 0.0
    return (sum(ord(char) for char in category.lower()) % 1000) / 1000


def _flag_from_text(*values: str | None, keywords: tuple[str, ...]) -> int:
    text = " ".join(value or "" for value in values).lower()
    return int(any(keyword in text for keyword in keywords))


def _holiday_flag(year: int, month: int, monthly_transactions: list) -> int:
    if month in {1, 11, 12}:
        return 1
    return int(any(
        _flag_from_text(
            getattr(tx, "category", None),
            getattr(tx, "description", None),
            getattr(tx, "merchant", None),
            keywords=("holiday", "christmas", "eid", "new year", "black friday"),
        )
        for tx in monthly_transactions
    ))


def _vacation_flag(year: int, month: int, monthly_transactions: list) -> int:
    if month in {7, 8}:
        return 1
    return int(any(
        _flag_from_text(
            getattr(tx, "category", None),
            getattr(tx, "description", None),
            getattr(tx, "merchant", None),
            keywords=("vacation", "travel", "hotel", "flight", "trip"),
        )
        for tx in monthly_transactions
    ))


def _aggregate_months(transactions) -> list[dict]:
    grouped: dict[str, dict] = defaultdict(lambda: {"expense": Decimal("0"), "categories": defaultdict(Decimal), "transactions": []})
    for transaction in transactions:
        if getattr(transaction, "type", None) != "expense":
            continue
        tx_date = transaction.transaction_date
        key = _month_key(tx_date.year, tx_date.month)
        grouped[key]["expense"] += _amount(transaction.amount)
        grouped[key]["categories"][transaction.category] += _amount(transaction.amount)
        grouped[key]["transactions"].append(transaction)

    rows = []
    for key in sorted(grouped):
        year, month = (int(part) for part in key.split("-"))
        expense = grouped[key]["expense"]
        categories = grouped[key]["categories"]
        dominant_category = None
        dominant_amount = Decimal("0")
        if categories:
            dominant_category, dominant_amount = max(categories.items(), key=lambda item: item[1])
        rows.append({
            "month": key,
            "year": year,
            "month_number": month,
            "expense_decimal": expense,
            "expense": round(float(expense), 2),
            "category_count": len(categories),
            "dominant_category": dominant_category,
            "dominant_category_share": round(float(dominant_amount / expense), 4) if expense > 0 else 0.0,
            "transactions": grouped[key]["transactions"],
        })
    return rows


def _calendar_features(row: dict) -> dict:
    year = row["year"]
    month = row["month_number"]
    first_day = date(year, month, 1)
    last_day = calendar.monthrange(year, month)[1]
    tx_days = [tx.transaction_date.day for tx in row.get("transactions", [])]
    return {
        "month": float(month),
        "month_sin": math.sin((2 * math.pi * month) / 12),
        "month_cos": math.cos((2 * math.pi * month) / 12),
        "day_of_week": float(first_day.weekday()),
        "is_weekend": float(first_day.weekday() >= 5),
        "is_month_start": float(any(day <= 3 for day in tx_days)),
        "is_month_end": float(any(day >= last_day - 2 for day in tx_days)),
        "category_count": float(row.get("category_count", 0)),
        "dominant_category_code": _category_code(row.get("dominant_category")),
        "dominant_category_share": float(row.get("dominant_category_share", 0)),
        "holiday_flag": float(_holiday_flag(year, month, row.get("transactions", []))),
        "vacation_flag": float(_vacation_flag(year, month, row.get("transactions", []))),
    }


def _row_features(rows: list[dict], index: int) -> list[float]:
    base = _calendar_features(rows[index])
    previous_expense = rows[index - 1]["expense"] if index > 0 else rows[index]["expense"]
    window = rows[max(0, index - 3):index] or [rows[index]]
    rolling_average = sum(row["expense"] for row in window) / len(window)
    base["previous_period_expense"] = previous_expense
    base["rolling_3_period_average"] = rolling_average
    return [float(base[name]) for name in FEATURES_USED]


def _next_period_features(rows: list[dict], year: int, month: int) -> list[float]:
    last = rows[-1]
    last_three = rows[-3:]
    synthetic_row = {
        "year": year,
        "month_number": month,
        "category_count": round(sum(row["category_count"] for row in last_three) / len(last_three)),
        "dominant_category": last.get("dominant_category"),
        "dominant_category_share": sum(row["dominant_category_share"] for row in last_three) / len(last_three),
        "transactions": [],
    }
    base = _calendar_features(synthetic_row)
    base["is_month_start"] = sum(_calendar_features(row)["is_month_start"] for row in last_three) / len(last_three)
    base["is_month_end"] = sum(_calendar_features(row)["is_month_end"] for row in last_three) / len(last_three)
    base["previous_period_expense"] = last["expense"]
    base["rolling_3_period_average"] = sum(row["expense"] for row in last_three) / len(last_three)
    return [float(base[name]) for name in FEATURES_USED]


def _baselines(rows: list[dict]) -> dict:
    expenses = [row["expense"] for row in rows]
    last_period = expenses[-1]
    moving_average = sum(expenses[-3:]) / min(3, len(expenses))
    previous = expenses[-2] if len(expenses) > 1 else last_period
    momentum = last_period - previous
    momentum_adjusted = max(0.0, moving_average + (momentum * 0.65))
    return {
        "last_period_expense": round(last_period, 2),
        "moving_average_expense": round(moving_average, 2),
        "momentum_adjusted_expense": round(momentum_adjusted, 2),
    }


def _trend(prediction: float, recent_average: float) -> str:
    if prediction > recent_average * 1.05:
        return "increasing"
    if prediction < recent_average * 0.95:
        return "decreasing"
    return "stable"


def _fit_random_forest(rows: list[dict], next_features: list[float]) -> float | None:
    if RandomForestRegressor is None:
        return None
    x_train = [_row_features(rows, index) for index in range(len(rows))]
    y_train = [row["expense"] for row in rows]
    model = RandomForestRegressor(
        n_estimators=250,
        random_state=42,
        min_samples_leaf=1,
    )
    model.fit(x_train, y_train)
    return max(float(model.predict([next_features])[0]), 0.0)


def generate_forecast(transactions, today: date | None = None) -> dict:
    today = today or date.today()
    rows = _aggregate_months(transactions)
    history = [{"month": row["month"], "expense": row["expense"]} for row in rows if row["expense"] > 0]
    baseline_values = _baselines(rows) if rows else {
        "last_period_expense": None,
        "moving_average_expense": None,
        "momentum_adjusted_expense": None,
    }

    if len(rows) < MIN_HISTORY_PERIODS:
        return {
            "status": "insufficient_data",
            "model_type": MODEL_TYPE,
            "predicted_expense": None,
            "predictedExpense": None,
            "history": history,
            "baselines": baseline_values,
            "features_used": FEATURES_USED,
            "message": "At least three months of expense history are required to generate a calendar-aware forecast.",
        }

    forecast_year, forecast_month = _next_month(today.year, today.month)
    next_features = _next_period_features(rows, forecast_year, forecast_month)
    rf_prediction = _fit_random_forest(rows, next_features)
    baselines = _baselines(rows)
    recent_average = baselines["moving_average_expense"]

    if rf_prediction is None:
        prediction = baselines["momentum_adjusted_expense"]
        estimator = "baseline_fallback"
    else:
        blended = (rf_prediction * 0.65) + (baselines["momentum_adjusted_expense"] * 0.35)
        prediction = max(0.0, blended)
        estimator = "RandomForestRegressor"

    if len(rows) >= 2 and rows[-1]["expense"] > rows[-2]["expense"]:
        prediction = max(prediction, baselines["momentum_adjusted_expense"])

    trend = _trend(prediction, recent_average)
    prediction = round(prediction, 2)
    return {
        "status": "ok",
        "model_type": MODEL_TYPE,
        "predicted_expense": prediction,
        "predictedExpense": prediction,
        "forecast_month": forecast_month,
        "forecast_year": forecast_year,
        "trend_direction": trend,
        "history": history,
        "recent_average": recent_average,
        "baselines": baselines,
        "baseline_last_period_expense": baselines["last_period_expense"],
        "baseline_moving_average_expense": baselines["moving_average_expense"],
        "random_forest_prediction": round(rf_prediction, 2) if rf_prediction is not None else None,
        "features_used": FEATURES_USED,
        "model_details": {
            "estimator": estimator,
            "training_periods": len(rows),
            "handles": ["calendar_cycles", "weekend_timing", "month_boundary_timing", "category_mix", "recent_spending_lag", "holiday_or_vacation_flags"],
        },
        "message": f"Calendar-aware Random Forest forecasting indicates spending is trending {trend}.",
    }
