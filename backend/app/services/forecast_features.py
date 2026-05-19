from __future__ import annotations

import math
from datetime import date
from decimal import Decimal
from typing import Any

import pandas as pd


FEATURE_COLUMNS = [
    "month",
    "month_sin",
    "month_cos",
    "quarter",
    "holiday_flag",
    "vacation_flag",
    "previous_period_expense",
    "rolling_3_period_average",
    "rolling_6_period_average",
    "expense_momentum",
    "previous_period_income",
    "rolling_3_income_average",
    "previous_transaction_count",
    "rolling_3_transaction_count",
    "previous_category_count",
    "rolling_3_category_count",
    "previous_top_category_code",
    "previous_top_category_share",
    "rolling_3_top_category_share",
]

FORBIDDEN_DIRECT_FEATURES = {
    "expense_total",
    "income_total",
    "expense_transaction_count",
    "category_count",
    "top_category_code",
    "top_category_share",
}

MIN_HISTORY_PERIODS = 3


def category_code(value: Any) -> float:
    if value is None or pd.isna(value):
        return 0.0
    text = str(value).strip().lower()
    if not text:
        return 0.0
    return (sum(ord(char) for char in text) % 1000) / 1000


def month_key(year: int, month: int) -> str:
    return f"{year:04d}-{month:02d}"


def add_months(year: int, month: int, offset: int) -> tuple[int, int]:
    idx = (year * 12 + month - 1) + offset
    return idx // 12, idx % 12 + 1


def next_month(year: int, month: int) -> tuple[int, int]:
    return add_months(year, month, 1)


def holiday_flag_for_month(month: int) -> int:
    return int(month in {1, 11, 12})


def vacation_flag_for_month(month: int) -> int:
    return int(month in {7, 8})


def _amount(value) -> Decimal:
    return Decimal(str(value or 0))


def _text_has_keywords(*values: str | None, keywords: tuple[str, ...]) -> bool:
    text = " ".join(value or "" for value in values).lower()
    return any(keyword in text for keyword in keywords)


def build_monthly_from_transactions(transactions) -> pd.DataFrame:
    rows: dict[str, dict] = {}
    for tx in transactions:
        tx_date = tx.transaction_date
        key = month_key(tx_date.year, tx_date.month)
        row = rows.setdefault(key, {
            "source": "runtime_postgresql",
            "user_id": "authenticated_user",
            "period": key,
            "year": tx_date.year,
            "month": tx_date.month,
            "expense_total": Decimal("0"),
            "expense_transaction_count": 0,
            "category_amounts": {},
            "category_count": 0,
            "income_total": Decimal("0"),
            "holiday_flag": holiday_flag_for_month(tx_date.month),
            "vacation_flag": vacation_flag_for_month(tx_date.month),
        })

        if tx.type == "income":
            row["income_total"] += _amount(tx.amount)
            continue

        if tx.type != "expense":
            continue

        amount = _amount(tx.amount)
        category = tx.category or "Other"
        row["expense_total"] += amount
        row["expense_transaction_count"] += 1
        row["category_amounts"][category] = row["category_amounts"].get(category, Decimal("0")) + amount
        if _text_has_keywords(
            category,
            getattr(tx, "description", None),
            getattr(tx, "merchant", None),
            keywords=("holiday", "christmas", "eid", "new year", "black friday"),
        ):
            row["holiday_flag"] = 1
        if _text_has_keywords(
            category,
            getattr(tx, "description", None),
            getattr(tx, "merchant", None),
            keywords=("vacation", "travel", "hotel", "flight", "trip"),
        ):
            row["vacation_flag"] = 1

    normalized = []
    for row in rows.values():
        categories = row.pop("category_amounts")
        row["category_count"] = len(categories)
        if categories and row["expense_total"] > 0:
            top_category, top_amount = max(categories.items(), key=lambda item: item[1])
            row["top_category"] = top_category
            row["top_category_amount"] = float(top_amount)
            row["top_category_share"] = float(top_amount / row["expense_total"])
        else:
            row["top_category"] = "Other"
            row["top_category_amount"] = 0.0
            row["top_category_share"] = 0.0
        row["expense_total"] = float(row["expense_total"])
        row["income_total"] = float(row["income_total"])
        normalized.append(row)

    return pd.DataFrame(normalized)


def add_next_period_placeholder(monthly: pd.DataFrame, year: int, month: int) -> pd.DataFrame:
    if monthly.empty:
        return monthly
    placeholder = {
        "source": monthly["source"].iloc[-1],
        "user_id": monthly["user_id"].iloc[-1],
        "period": month_key(year, month),
        "year": year,
        "month": month,
        "expense_total": None,
        "expense_transaction_count": 0,
        "category_count": 0,
        "income_total": 0.0,
        "top_category": "Other",
        "top_category_amount": 0.0,
        "top_category_share": 0.0,
        "holiday_flag": holiday_flag_for_month(month),
        "vacation_flag": vacation_flag_for_month(month),
    }
    return pd.concat([monthly, pd.DataFrame([placeholder])], ignore_index=True)


def add_no_leakage_features(monthly: pd.DataFrame, *, keep_missing_target: bool = False) -> pd.DataFrame:
    if monthly.empty:
        return monthly.copy()

    df = monthly.copy()
    df["period_date"] = pd.to_datetime(df["period"] + "-01", errors="coerce")
    df = df.dropna(subset=["period_date"])
    df = df.sort_values(["source", "user_id", "period_date"]).reset_index(drop=True)

    for column in ["expense_total", "income_total", "expense_transaction_count", "category_count", "top_category_share", "holiday_flag", "vacation_flag"]:
        if column not in df.columns:
            df[column] = 0
        df[column] = pd.to_numeric(df[column], errors="coerce")

    df["top_category"] = df.get("top_category", "Other")
    df["top_category"] = df["top_category"].fillna("Other")
    df["top_category_code"] = df["top_category"].apply(category_code)
    df["month"] = pd.to_numeric(df["month"], errors="coerce").fillna(df["period_date"].dt.month)
    df["year"] = pd.to_numeric(df["year"], errors="coerce").fillna(df["period_date"].dt.year)
    df["month_sin"] = df["month"].apply(lambda month: math.sin((2 * math.pi * float(month)) / 12))
    df["month_cos"] = df["month"].apply(lambda month: math.cos((2 * math.pi * float(month)) / 12))
    df["quarter"] = df["period_date"].dt.quarter
    df["holiday_flag"] = df["holiday_flag"].fillna(0).astype(int)
    df["vacation_flag"] = df["vacation_flag"].fillna(0).astype(int)

    group_keys = ["source", "user_id"]
    grouped = df.groupby(group_keys, sort=False)

    df["previous_period_expense"] = grouped["expense_total"].shift(1)
    df["rolling_3_period_average"] = grouped["expense_total"].transform(lambda s: s.shift(1).rolling(3, min_periods=1).mean())
    df["rolling_6_period_average"] = grouped["expense_total"].transform(lambda s: s.shift(1).rolling(6, min_periods=1).mean())
    df["expense_momentum"] = grouped["expense_total"].transform(lambda s: s.shift(1) - s.shift(2))
    df["previous_period_income"] = grouped["income_total"].shift(1)
    df["rolling_3_income_average"] = grouped["income_total"].transform(lambda s: s.shift(1).rolling(3, min_periods=1).mean())
    df["previous_transaction_count"] = grouped["expense_transaction_count"].shift(1)
    df["rolling_3_transaction_count"] = grouped["expense_transaction_count"].transform(lambda s: s.shift(1).rolling(3, min_periods=1).mean())
    df["previous_category_count"] = grouped["category_count"].shift(1)
    df["rolling_3_category_count"] = grouped["category_count"].transform(lambda s: s.shift(1).rolling(3, min_periods=1).mean())
    df["previous_top_category_code"] = grouped["top_category_code"].shift(1)
    df["previous_top_category_share"] = grouped["top_category_share"].shift(1)
    df["rolling_3_top_category_share"] = grouped["top_category_share"].transform(lambda s: s.shift(1).rolling(3, min_periods=1).mean())

    required = [
        "previous_period_expense",
        "rolling_3_period_average",
        "rolling_6_period_average",
        "previous_period_income",
        "rolling_3_income_average",
        "previous_transaction_count",
        "rolling_3_transaction_count",
        "previous_category_count",
        "rolling_3_category_count",
        "previous_top_category_code",
        "previous_top_category_share",
        "rolling_3_top_category_share",
    ]
    if keep_missing_target:
        df = df.dropna(subset=required).copy()
    else:
        df = df.dropna(subset=required + ["expense_total"]).copy()

    df["expense_momentum"] = df["expense_momentum"].fillna(0.0)
    return df.reset_index(drop=True)


def filter_usable_groups(featured: pd.DataFrame, min_rows: int = 6) -> pd.DataFrame:
    if featured.empty:
        return featured.copy()
    sizes = featured.groupby(["source", "user_id"]).size().reset_index(name="row_count")
    usable = sizes[sizes["row_count"] >= min_rows][["source", "user_id"]]
    return featured.merge(usable, on=["source", "user_id"], how="inner").reset_index(drop=True)


def build_next_feature_vector(monthly: pd.DataFrame, year: int, month: int, feature_columns: list[str] | None = None) -> dict[str, float]:
    feature_columns = feature_columns or FEATURE_COLUMNS
    with_next = add_next_period_placeholder(monthly, year, month)
    featured = add_no_leakage_features(with_next, keep_missing_target=True)
    if featured.empty:
        raise ValueError("Not enough history to build next-period forecast features.")
    next_row = featured.sort_values(["source", "user_id", "period_date"]).iloc[-1]
    return {column: float(next_row[column]) for column in feature_columns}


def build_baselines(monthly: pd.DataFrame) -> dict[str, float | None]:
    expense_rows = monthly[pd.to_numeric(monthly["expense_total"], errors="coerce").fillna(0) > 0].copy()
    if expense_rows.empty:
        return {
            "last_period_expense": None,
            "moving_average_expense": None,
            "momentum_adjusted_expense": None,
        }
    expenses = pd.to_numeric(expense_rows.sort_values("period")["expense_total"], errors="coerce").dropna().tolist()
    last_period = expenses[-1]
    previous = expenses[-2] if len(expenses) > 1 else last_period
    moving_average = sum(expenses[-3:]) / min(3, len(expenses))
    momentum_adjusted = max(0.0, moving_average + ((last_period - previous) * 0.65))
    return {
        "last_period_expense": round(float(last_period), 2),
        "moving_average_expense": round(float(moving_average), 2),
        "momentum_adjusted_expense": round(float(momentum_adjusted), 2),
    }


def monthly_history(monthly: pd.DataFrame) -> list[dict]:
    if monthly.empty:
        return []
    df = monthly.copy()
    df["expense_total"] = pd.to_numeric(df["expense_total"], errors="coerce").fillna(0.0)
    df = df[df["expense_total"] > 0].sort_values("period")
    return [
        {"month": str(row.period), "expense": round(float(row.expense_total), 2)}
        for row in df.itertuples(index=False)
    ]
