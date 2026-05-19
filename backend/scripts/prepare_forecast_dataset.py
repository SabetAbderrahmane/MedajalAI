from __future__ import annotations

import json
import math
import random
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import pandas as pd


BACKEND_DIR = Path(__file__).resolve().parents[1]
RAW_DIR = BACKEND_DIR / "data" / "raw"
PROCESSED_DIR = BACKEND_DIR / "data" / "processed"

PERSONAL_FINANCE_FILE = RAW_DIR / "Personal_Finance_Dataset.csv"
TRACKER_FILE = RAW_DIR / "personal_finance_tracker_dataset.csv"
BUDGETWISE_FILE = RAW_DIR / "budgetwise_finance_dataset.csv"

UNIFIED_OUTPUT = PROCESSED_DIR / "unified_transactions.csv"
MONTHLY_OUTPUT = PROCESSED_DIR / "monthly_forecast_dataset.csv"
PROFILE_OUTPUT = PROCESSED_DIR / "dataset_profile.json"

RANDOM_SEED = 42
MAX_TRANSACTION_AMOUNT = 50_000
MAX_MONTHLY_AMOUNT = 100_000


CATEGORY_MAP = {
    # Food
    "food": "Food",
    "foods": "Food",
    "fodd": "Food",
    "fod": "Food",
    "foodd": "Food",
    "food & drink": "Food",
    "groceries": "Food",
    "dining out": "Food",

    # Rent / housing
    "rent": "Rent",
    "rentt": "Rent",
    "rnt": "Rent",
    "mortgage": "Rent",
    "rent or mortgage": "Rent",

    # Transport
    "transport": "Transport",
    "transportation": "Transport",
    "travel transport": "Transport",

    # Utilities
    "utility": "Utilities",
    "utilities": "Utilities",
    "utilties": "Utilities",
    "utlities": "Utilities",
    "bills": "Utilities",

    # Entertainment
    "entertain": "Entertainment",
    "entertainment": "Entertainment",
    "entrtnmnt": "Entertainment",

    # Education
    "education": "Education",
    "educaton": "Education",

    # Health
    "health": "Healthcare",
    "healthcare": "Healthcare",
    "health & fitness": "Healthcare",
    "medical": "Healthcare",

    # Travel
    "travel": "Travel",
    "traval": "Travel",
    "travl": "Travel",
    "vacation": "Travel",
    "flight": "Travel",
    "hotel": "Travel",

    # Income / investment
    "salary": "Salary",
    "freelance": "Freelance",
    "bonus": "Bonus",
    "investment": "Investment",
    "investments": "Investment",

    # Other
    "insurance": "Insurance",
    "shopping": "Shopping",
    "subscription": "Subscriptions",
    "subscriptions": "Subscriptions",
    "other": "Other",
    "others": "Other",
}


def ensure_dirs() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)


def clean_text(value: Any) -> str:
    if value is None or pd.isna(value):
        return ""
    return str(value).strip()


def normalize_category(value: Any) -> str:
    raw = clean_text(value)
    if not raw:
        return "Other"

    key = raw.lower().strip()
    key = key.replace("_", " ").replace("-", " ")
    key = " ".join(key.split())

    if key in CATEGORY_MAP:
        return CATEGORY_MAP[key]

    # Fuzzy rescue for common noisy variants.
    if "food" in key or key in {"fod", "foodd"}:
        return "Food"
    if "rent" in key or key == "rnt":
        return "Rent"
    if "util" in key:
        return "Utilities"
    if "transport" in key:
        return "Transport"
    if "entertain" in key or "entrtn" in key:
        return "Entertainment"
    if "educ" in key:
        return "Education"
    if "health" in key or "medical" in key:
        return "Healthcare"
    if "travel" in key or "traval" in key or "travl" in key:
        return "Travel"
    if "shop" in key:
        return "Shopping"
    if "invest" in key:
        return "Investment"

    return raw.title()


def normalize_type(value: Any, category: str | None = None) -> str:
    raw = clean_text(value).lower()
    cat = clean_text(category).lower()

    if raw in {"income", "credit", "inflow"}:
        return "income"
    if raw in {"expense", "debit", "outflow"}:
        return "expense"

    if cat in {"salary", "freelance", "bonus", "investment", "investments"}:
        return "income"

    return "expense"


def parse_mixed_dates(series: pd.Series) -> pd.Series:
    text = series.astype(str).str.strip()
    text = text.replace({"": None, "nan": None, "NaN": None, "None": None})

    parsed = pd.to_datetime(text, errors="coerce", format="mixed", dayfirst=False)

    missing = parsed.isna()
    if missing.any():
        parsed_dayfirst = pd.to_datetime(text[missing], errors="coerce", format="mixed", dayfirst=True)
        parsed.loc[missing] = parsed_dayfirst

    return parsed.dt.date


def clean_amount_series(series: pd.Series) -> pd.Series:
    cleaned = (
        series.astype(str)
        .str.replace(",", "", regex=False)
        .str.replace("$", "", regex=False)
        .str.replace("¥", "", regex=False)
        .str.replace("￥", "", regex=False)
        .str.strip()
    )
    return pd.to_numeric(cleaned, errors="coerce")


def standardize_rows(df: pd.DataFrame) -> pd.DataFrame:
    wanted = [
        "source",
        "source_record_id",
        "source_user_id",
        "user_id",
        "transaction_date",
        "type",
        "category",
        "amount",
        "description",
        "granularity",
    ]

    for column in wanted:
        if column not in df.columns:
            df[column] = ""

    df = df[wanted].copy()

    df["transaction_date"] = pd.to_datetime(df["transaction_date"], errors="coerce").dt.date
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce")
    df["type"] = df["type"].apply(lambda value: normalize_type(value))
    df["category"] = df["category"].apply(normalize_category)
    df["description"] = df["description"].fillna("").astype(str)
    df["granularity"] = df["granularity"].replace("", "transaction")

    df = df.dropna(subset=["transaction_date", "amount"])
    df = df[df["amount"] > 0]
    df = df[df["amount"] <= MAX_TRANSACTION_AMOUNT]

    return df.reset_index(drop=True)


def load_personal_finance_dataset() -> pd.DataFrame:
    if not PERSONAL_FINANCE_FILE.exists():
        print(f"[skip] Missing {PERSONAL_FINANCE_FILE}")
        return pd.DataFrame()

    df = pd.read_csv(PERSONAL_FINANCE_FILE)
    out = pd.DataFrame()
    out["source"] = "personal_finance_dataset"
    out["source_record_id"] = [f"personal_finance_{i}" for i in range(len(df))]
    out["source_user_id"] = "public_personal_finance_user"
    out["user_id"] = "external_personal_finance_user"
    out["transaction_date"] = parse_mixed_dates(df["Date"])
    out["type"] = df["Type"].apply(lambda value: normalize_type(value))
    out["category"] = df["Category"].apply(normalize_category)
    out["amount"] = clean_amount_series(df["Amount"])
    out["description"] = df["Transaction Description"].fillna("").astype(str)
    out["granularity"] = "transaction"

    return standardize_rows(out)


def load_budgetwise_dataset() -> pd.DataFrame:
    if not BUDGETWISE_FILE.exists():
        print(f"[skip] Missing {BUDGETWISE_FILE}")
        return pd.DataFrame()

    df = pd.read_csv(BUDGETWISE_FILE)
    out = pd.DataFrame()
    out["source"] = "budgetwise_finance_dataset"
    out["source_record_id"] = df["transaction_id"].fillna("").astype(str)
    out["source_user_id"] = df["user_id"].fillna("unknown").astype(str)
    out["user_id"] = "budgetwise_" + df["user_id"].fillna("unknown").astype(str)
    out["transaction_date"] = parse_mixed_dates(df["date"])
    out["type"] = df["transaction_type"].apply(lambda value: normalize_type(value))
    out["category"] = df["category"].apply(normalize_category)
    out["amount"] = clean_amount_series(df["amount"])
    out["description"] = (
        df["notes"].fillna("").astype(str)
        + " | payment_mode="
        + df["payment_mode"].fillna("").astype(str)
        + " | location="
        + df["location"].fillna("").astype(str)
    )
    out["granularity"] = "transaction"

    cleaned = standardize_rows(out)

    # Extra filter for this noisy dataset.
    cleaned = cleaned[cleaned["amount"] <= MAX_TRANSACTION_AMOUNT].copy()
    cleaned = cleaned.reset_index(drop=True)

    return cleaned


def load_tracker_dataset() -> pd.DataFrame:
    if not TRACKER_FILE.exists():
        print(f"[skip] Missing {TRACKER_FILE}")
        return pd.DataFrame()

    df = pd.read_csv(TRACKER_FILE)
    base_dates = parse_mixed_dates(df["date"])

    rows: list[dict[str, Any]] = []

    for idx, row in df.iterrows():
        tx_date = base_dates.iloc[idx]
        if pd.isna(tx_date):
            continue

        source_user = str(row.get("user_id", "unknown"))
        user_id = f"tracker_{source_user}"

        monthly_income = pd.to_numeric(row.get("monthly_income"), errors="coerce")
        monthly_expense = pd.to_numeric(row.get("monthly_expense_total"), errors="coerce")
        category = normalize_category(row.get("category"))

        if pd.notna(monthly_income) and 0 < monthly_income <= MAX_MONTHLY_AMOUNT:
            rows.append({
                "source": "personal_finance_tracker_dataset",
                "source_record_id": f"tracker_{idx}_income",
                "source_user_id": source_user,
                "user_id": user_id,
                "transaction_date": tx_date,
                "type": "income",
                "category": "Income",
                "amount": float(monthly_income),
                "description": f"Monthly income snapshot | income_type={row.get('income_type', '')}",
                "granularity": "monthly_snapshot",
            })

        if pd.notna(monthly_expense) and 0 < monthly_expense <= MAX_MONTHLY_AMOUNT:
            rows.append({
                "source": "personal_finance_tracker_dataset",
                "source_record_id": f"tracker_{idx}_expense",
                "source_user_id": source_user,
                "user_id": user_id,
                "transaction_date": tx_date,
                "type": "expense",
                "category": category,
                "amount": float(monthly_expense),
                "description": (
                    f"Monthly expense snapshot | scenario={row.get('financial_scenario', '')} "
                    f"| stress={row.get('financial_stress_level', '')}"
                ),
                "granularity": "monthly_snapshot",
            })

    return standardize_rows(pd.DataFrame(rows))


def add_months(start_year: int, start_month: int, offset: int) -> tuple[int, int]:
    idx = (start_year * 12 + start_month - 1) + offset
    return idx // 12, idx % 12 + 1


def safe_date(year: int, month: int, day: int) -> date:
    while True:
        try:
            return date(year, month, day)
        except ValueError:
            day -= 1


def generate_synthetic_transactions(month_count: int = 24) -> pd.DataFrame:
    rng = random.Random(RANDOM_SEED)
    rows: list[dict[str, Any]] = []

    start_year = 2024
    start_month = 1
    user_id = "synthetic_demo_user"

    for offset in range(month_count):
        year, month = add_months(start_year, start_month, offset)

        seasonal_multiplier = 1.0
        if month in {7, 8}:
            seasonal_multiplier += 0.25
        if month in {11, 12, 1}:
            seasonal_multiplier += 0.30

        trend_multiplier = 1.0 + (offset * 0.012)

        income = 3200 + rng.randint(-120, 180)
        rows.append({
            "source": "synthetic_finance_dataset",
            "source_record_id": f"synthetic_{year}_{month}_income",
            "source_user_id": user_id,
            "user_id": user_id,
            "transaction_date": safe_date(year, month, 1),
            "type": "income",
            "category": "Income",
            "amount": round(income, 2),
            "description": "Synthetic monthly salary",
            "granularity": "synthetic_transaction",
        })

        fixed_expenses = [
            ("Rent", 900, 2, "Monthly rent"),
            ("Utilities", 160, 27, "Electricity, water, internet bills"),
            ("Insurance", 120, 5, "Insurance payment"),
        ]

        for category, base, day, description in fixed_expenses:
            amount = base * trend_multiplier + rng.randint(-20, 25)
            rows.append({
                "source": "synthetic_finance_dataset",
                "source_record_id": f"synthetic_{year}_{month}_{category.lower()}",
                "source_user_id": user_id,
                "user_id": user_id,
                "transaction_date": safe_date(year, month, day),
                "type": "expense",
                "category": category,
                "amount": round(max(amount, 1), 2),
                "description": description,
                "granularity": "synthetic_transaction",
            })

        # Food several times per month.
        for i, day in enumerate([4, 9, 14, 19, 24]):
            amount = rng.uniform(35, 95) * trend_multiplier
            rows.append({
                "source": "synthetic_finance_dataset",
                "source_record_id": f"synthetic_{year}_{month}_food_{i}",
                "source_user_id": user_id,
                "user_id": user_id,
                "transaction_date": safe_date(year, month, day),
                "type": "expense",
                "category": "Food",
                "amount": round(amount, 2),
                "description": "Synthetic grocery and food spending",
                "granularity": "synthetic_transaction",
            })

        # Transport mostly weekdays.
        for i, day in enumerate([6, 13, 20, 26]):
            amount = rng.uniform(18, 55) * trend_multiplier
            rows.append({
                "source": "synthetic_finance_dataset",
                "source_record_id": f"synthetic_{year}_{month}_transport_{i}",
                "source_user_id": user_id,
                "user_id": user_id,
                "transaction_date": safe_date(year, month, day),
                "type": "expense",
                "category": "Transport",
                "amount": round(amount, 2),
                "description": "Synthetic commute and transport spending",
                "granularity": "synthetic_transaction",
            })

        # Weekend entertainment.
        for i, day in enumerate([12, 21]):
            amount = rng.uniform(45, 140) * trend_multiplier
            rows.append({
                "source": "synthetic_finance_dataset",
                "source_record_id": f"synthetic_{year}_{month}_entertainment_{i}",
                "source_user_id": user_id,
                "user_id": user_id,
                "transaction_date": safe_date(year, month, day),
                "type": "expense",
                "category": "Entertainment",
                "amount": round(amount, 2),
                "description": "Synthetic weekend entertainment spending",
                "granularity": "synthetic_transaction",
            })

        # Holiday shopping spikes.
        if month in {11, 12, 1}:
            rows.append({
                "source": "synthetic_finance_dataset",
                "source_record_id": f"synthetic_{year}_{month}_holiday_shopping",
                "source_user_id": user_id,
                "user_id": user_id,
                "transaction_date": safe_date(year, month, 23),
                "type": "expense",
                "category": "Shopping",
                "amount": round(rng.uniform(350, 850) * seasonal_multiplier, 2),
                "description": "Synthetic holiday shopping spike",
                "granularity": "synthetic_transaction",
            })

        # Vacation/travel spikes.
        if month in {7, 8}:
            rows.append({
                "source": "synthetic_finance_dataset",
                "source_record_id": f"synthetic_{year}_{month}_vacation_travel",
                "source_user_id": user_id,
                "user_id": user_id,
                "transaction_date": safe_date(year, month, 15),
                "type": "expense",
                "category": "Travel",
                "amount": round(rng.uniform(500, 1300) * seasonal_multiplier, 2),
                "description": "Synthetic vacation travel spike",
                "granularity": "synthetic_transaction",
            })

    return standardize_rows(pd.DataFrame(rows))


def make_monthly_forecast_dataset(unified: pd.DataFrame) -> pd.DataFrame:
    df = unified.copy()
    df["transaction_date"] = pd.to_datetime(df["transaction_date"])
    df["year"] = df["transaction_date"].dt.year
    df["month"] = df["transaction_date"].dt.month
    df["period"] = df["transaction_date"].dt.to_period("M").astype(str)

    expense = df[df["type"] == "expense"].copy()
    income = df[df["type"] == "income"].copy()

    expense_grouped = (
        expense.groupby(["source", "user_id", "period", "year", "month"], as_index=False)
        .agg(
            expense_total=("amount", "sum"),
            expense_transaction_count=("amount", "count"),
            category_count=("category", "nunique"),
        )
    )

    income_grouped = (
        income.groupby(["source", "user_id", "period"], as_index=False)
        .agg(income_total=("amount", "sum"))
    )

    monthly = expense_grouped.merge(income_grouped, on=["source", "user_id", "period"], how="left")
    monthly["income_total"] = monthly["income_total"].fillna(0.0)

    top_categories = (
        expense.groupby(["source", "user_id", "period", "category"], as_index=False)["amount"]
        .sum()
        .sort_values(["source", "user_id", "period", "amount"], ascending=[True, True, True, False])
        .drop_duplicates(["source", "user_id", "period"])
        .rename(columns={"category": "top_category", "amount": "top_category_amount"})
    )

    monthly = monthly.merge(
        top_categories[["source", "user_id", "period", "top_category", "top_category_amount"]],
        on=["source", "user_id", "period"],
        how="left",
    )

    monthly["top_category_share"] = (
        monthly["top_category_amount"] / monthly["expense_total"]
    ).replace([math.inf, -math.inf], 0).fillna(0)

    monthly["holiday_flag"] = monthly["month"].isin([1, 11, 12]).astype(int)
    monthly["vacation_flag"] = monthly["month"].isin([7, 8]).astype(int)

    monthly = monthly.sort_values(["source", "user_id", "period"]).reset_index(drop=True)

    return monthly


def build_profile(unified: pd.DataFrame, monthly: pd.DataFrame) -> dict[str, Any]:
    return {
        "raw_dir": str(RAW_DIR),
        "processed_dir": str(PROCESSED_DIR),
        "total_unified_rows": int(len(unified)),
        "total_monthly_rows": int(len(monthly)),
        "sources": unified["source"].value_counts().to_dict() if not unified.empty else {},
        "transaction_types": unified["type"].value_counts().to_dict() if not unified.empty else {},
        "categories": unified["category"].value_counts().head(30).to_dict() if not unified.empty else {},
        "date_min": str(unified["transaction_date"].min()) if not unified.empty else None,
        "date_max": str(unified["transaction_date"].max()) if not unified.empty else None,
        "expense_rows": int((unified["type"] == "expense").sum()) if not unified.empty else 0,
        "income_rows": int((unified["type"] == "income").sum()) if not unified.empty else 0,
        "notes": [
            "Public and synthetic data are used for prototype forecasting evaluation.",
            "Runtime Medajal AI forecasts should still use each authenticated user's PostgreSQL transactions.",
            "Rows with invalid dates, missing amounts, non-positive amounts, or extreme transaction outliers are removed.",
        ],
    }


def main() -> None:
    ensure_dirs()

    datasets = [
        load_personal_finance_dataset(),
        load_budgetwise_dataset(),
        load_tracker_dataset(),
        generate_synthetic_transactions(month_count=24),
    ]

    non_empty = [df for df in datasets if not df.empty]
    if not non_empty:
        raise RuntimeError(f"No usable datasets found in {RAW_DIR}")

    unified = pd.concat(non_empty, ignore_index=True)
    unified = standardize_rows(unified)

    # Deduplicate obvious repeated rows.
    unified = unified.drop_duplicates(
        subset=[
            "source",
            "source_record_id",
            "user_id",
            "transaction_date",
            "type",
            "category",
            "amount",
        ]
    ).reset_index(drop=True)

    monthly = make_monthly_forecast_dataset(unified)
    profile = build_profile(unified, monthly)

    unified.to_csv(UNIFIED_OUTPUT, index=False)
    monthly.to_csv(MONTHLY_OUTPUT, index=False)

    with PROFILE_OUTPUT.open("w", encoding="utf-8") as f:
        json.dump(profile, f, indent=2, ensure_ascii=False)

    print("Forecast dataset preparation complete.")
    print(f"Unified transactions: {UNIFIED_OUTPUT}")
    print(f"Monthly forecast dataset: {MONTHLY_OUTPUT}")
    print(f"Dataset profile: {PROFILE_OUTPUT}")
    print(json.dumps(profile, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()