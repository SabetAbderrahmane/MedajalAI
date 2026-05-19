from datetime import date
from decimal import Decimal
import json
from pathlib import Path
import shutil
from types import SimpleNamespace
from uuid import uuid4

import joblib
import numpy as np
import pandas as pd

from app.services import forecasting
from app.services.forecast_features import FEATURE_COLUMNS, FORBIDDEN_DIRECT_FEATURES, add_no_leakage_features, build_monthly_from_transactions
from app.services.recurring_expense_estimator import estimate_fixed_recurring_expenses
from app.services.variable_spending_estimator import estimate_variable_spending
from scripts.train_forecast_model import load_featured_dataset, metrics_for, train_and_evaluate


class DummyLogModel:
    def __init__(self, value: float):
        self.value = value

    def predict(self, frame):
        return np.array([np.log1p(self.value) for _ in range(len(frame))])


def tx(year, month, amount, category="Food", day=1, description=None, tx_type="expense"):
    return SimpleNamespace(
        type=tx_type,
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
        transactions.append(tx(year, month, 3000, "Income", 1, tx_type="income"))
        transactions.append(tx(year, month, value * 0.6, "Food", 2))
        transactions.append(tx(year, month, value * 0.4, "Utilities", 27))
    return transactions


def clear_artifact_cache():
    forecasting._load_pretrained_artifact.cache_clear()


def scratch_dir() -> Path:
    path = Path("app/tests/.tmp_forecasting") / uuid4().hex
    path.mkdir(parents=True, exist_ok=True)
    return path


def cleanup(path: Path) -> None:
    shutil.rmtree(path, ignore_errors=True)


def test_insufficient_history_still_returns_insufficient_data(monkeypatch):
    work = scratch_dir()
    monkeypatch.setattr(forecasting, "MODEL_PATH", work / "missing.joblib")
    monkeypatch.setattr(forecasting, "SCHEMA_PATH", work / "missing.json")
    clear_artifact_cache()

    try:
        result = forecasting.generate_forecast([tx(2026, 4, 1000), tx(2026, 5, 1200)], today=date(2026, 5, 19))
    finally:
        cleanup(work)

    assert result["status"] == "insufficient_data"
    assert result["predicted_expense"] is None
    assert result["features_used"] == FEATURE_COLUMNS


def test_pretrained_artifact_missing_falls_back_safely(monkeypatch):
    work = scratch_dir()
    monkeypatch.setattr(forecasting, "MODEL_PATH", work / "missing.joblib")
    monkeypatch.setattr(forecasting, "SCHEMA_PATH", work / "missing.json")
    clear_artifact_cache()

    try:
        result = forecasting.generate_forecast(monthly_series(2026, 1, [1000, 1200, 1600, 2300]), today=date(2026, 4, 19))
    finally:
        cleanup(work)

    assert result["status"] == "ok"
    assert result["model_type"] == "calendar_aware_random_forest"
    assert result["predicted_expense"] > 0
    assert result["model_details"]["estimator"] in {
        "moving_average_baseline_with_component_breakdown",
        "component_baseline_without_pretrained_artifact",
        "dynamic_random_forest",
        "baseline_fallback",
    }


def test_generated_forecast_keeps_existing_response_fields(monkeypatch):
    work = scratch_dir()
    monkeypatch.setattr(forecasting, "MODEL_PATH", work / "missing.joblib")
    monkeypatch.setattr(forecasting, "SCHEMA_PATH", work / "missing.json")
    clear_artifact_cache()

    try:
        result = forecasting.generate_forecast(monthly_series(2026, 1, [1000, 1010, 990, 1005]), today=date(2026, 4, 19))
    finally:
        cleanup(work)

    for field in [
        "status",
        "model_type",
        "predicted_expense",
        "predictedExpense",
        "forecast_month",
        "forecast_year",
        "trend_direction",
        "history",
        "baselines",
        "features_used",
        "model_details",
        "message",
    ]:
        assert field in result
    assert result["predicted_expense"] == result["predictedExpense"]
    assert "forecast_components" in result
    assert "history_tier" in result
    assert "pretrained_artifact_used" in result


def test_fixed_recurring_expense_estimator_detects_bills_debts_and_patterns():
    bill = SimpleNamespace(name="Internet", amount=Decimal("45"), category="Utilities", is_active=True)
    debt = SimpleNamespace(creditor_name="Student Loan", minimum_payment=Decimal("120"))
    transactions = monthly_series(2026, 1, [1000, 1050, 1100])
    transactions.extend([tx(2026, 1, 800, "Rent"), tx(2026, 2, 800, "Rent"), tx(2026, 3, 800, "Rent")])

    result = estimate_fixed_recurring_expenses(transactions, bills=[bill], debts=[debt])

    assert result["fixed_expense_estimate"] >= 965
    assert result["fixed_components"]


def test_variable_spending_fallback_uses_category_rolling_average():
    transactions = monthly_series(2026, 1, [1000, 1200, 1400])
    baselines = {"moving_average_expense": 1200}

    result = estimate_variable_spending(transactions, baselines=baselines, fixed_estimate=0)

    assert result["variable_expense_estimate"] > 0
    assert result["estimator_used"] == "category_rolling_average"


def test_three_to_six_months_uses_baseline_tier(monkeypatch):
    work = scratch_dir()
    monkeypatch.setattr(forecasting, "MODEL_PATH", work / "missing.joblib")
    monkeypatch.setattr(forecasting, "SCHEMA_PATH", work / "missing.json")
    clear_artifact_cache()

    try:
        result = forecasting.generate_forecast(monthly_series(2026, 1, [1000, 1100, 1200, 1300]), today=date(2026, 4, 19))
    finally:
        cleanup(work)

    assert result["history_tier"] == "3_to_6_months"
    assert result["pretrained_artifact_used"] is False
    assert result["model_details"]["estimator"] == "moving_average_baseline_with_component_breakdown"


def test_six_plus_months_can_use_pretrained_artifact(monkeypatch):
    work = scratch_dir()
    model_path = work / "forecast_model.joblib"
    schema_path = work / "forecast_feature_schema.json"
    joblib.dump(DummyLogModel(2000), model_path)
    schema_path.write_text(json.dumps({
        "feature_columns": FEATURE_COLUMNS,
        "target_transform": "log1p",
        "selected_estimator": "dummy_log_model",
        "model_type": "pretrained_calendar_aware_gradient_boosting",
    }), encoding="utf-8")
    monkeypatch.setattr(forecasting, "MODEL_PATH", model_path)
    monkeypatch.setattr(forecasting, "SCHEMA_PATH", schema_path)
    clear_artifact_cache()

    try:
        result = forecasting.generate_forecast(monthly_series(2026, 1, [1000, 1100, 1200, 1300, 1400, 1500]), today=date(2026, 6, 19))
    finally:
        cleanup(work)

    assert result["status"] == "ok"
    assert result["model_type"] == "hybrid_pretrained_calendar_aware_forecast"
    assert result["pretrained_artifact_used"] is True
    assert result["model_details"]["pretrained_raw_prediction"] == 2000


def test_pretrained_log_target_inverse_transform_is_applied(monkeypatch):
    work = scratch_dir()
    model_path = work / "forecast_model.joblib"
    schema_path = work / "forecast_feature_schema.json"
    joblib.dump(DummyLogModel(2345), model_path)
    schema_path.write_text(json.dumps({"feature_columns": FEATURE_COLUMNS, "target_transform": "log1p"}), encoding="utf-8")
    monkeypatch.setattr(forecasting, "MODEL_PATH", model_path)
    monkeypatch.setattr(forecasting, "SCHEMA_PATH", schema_path)
    clear_artifact_cache()

    try:
        monthly = build_monthly_from_transactions(monthly_series(2026, 1, [1000, 1100, 1200, 1300, 1400, 1500]))
        prediction, _, _ = forecasting._predict_pretrained(monthly, 2026, 7)
    finally:
        cleanup(work)

    assert round(prediction, 2) == 2345


def test_wape_and_smape_metrics_are_zero_safe():
    result = metrics_for(pd.Series([0, 100]), pd.Series([0, 90]))

    assert result["wape_percent"] == 10
    assert result["smape_percent"] is not None


def test_budgetwise_stress_test_metrics_are_reported_if_artifact_exists():
    path = Path("ml_artifacts/forecast_metrics.json")
    if not path.exists():
        path = Path("backend/ml_artifacts/forecast_metrics.json")
    if not path.exists():
        return

    metrics = json.loads(path.read_text(encoding="utf-8"))
    stress = metrics.get("stress_test_metrics") or {}
    source = metrics.get("reported_metrics_by_source") or metrics.get("metrics_by_source") or {}

    assert "budgetwise_only" in stress or "budgetwise_only" in source


def test_feature_schema_order_is_respected_on_artifact_mismatch(monkeypatch):
    work = scratch_dir()
    model_path = work / "forecast_model.joblib"
    schema_path = work / "forecast_feature_schema.json"
    model_path.write_bytes(b"placeholder")
    schema_path.write_text('{"feature_columns": ["rolling_3_period_average", "month"]}', encoding="utf-8")
    monkeypatch.setattr(forecasting, "MODEL_PATH", model_path)
    monkeypatch.setattr(forecasting, "SCHEMA_PATH", schema_path)
    clear_artifact_cache()

    try:
        result = forecasting.generate_forecast(monthly_series(2026, 1, [1000, 1200, 1400, 1600, 1800, 2000]), today=date(2026, 6, 19))
    finally:
        cleanup(work)

    assert result["status"] == "ok"
    assert result["model_type"] == "hybrid_pretrained_calendar_aware_forecast"
    assert "schema" in result["model_details"].get("pretrained_artifact_error", "").lower()


def test_no_leakage_features_exclude_current_period_fields():
    assert not (set(FEATURE_COLUMNS) & FORBIDDEN_DIRECT_FEATURES)

    monthly = pd.DataFrame([
        {
            "source": "fixture",
            "user_id": "u1",
            "period": f"2026-{month:02d}",
            "year": 2026,
            "month": month,
            "expense_total": 1000 + month * 20,
            "expense_transaction_count": month,
            "category_count": 2,
            "income_total": 3000 + month,
            "top_category": "Food",
            "top_category_share": 0.6,
            "holiday_flag": int(month in {1, 11, 12}),
            "vacation_flag": int(month in {7, 8}),
        }
        for month in range(1, 7)
    ])
    featured = add_no_leakage_features(monthly)
    assert "previous_transaction_count" in featured.columns
    assert "rolling_3_category_count" in featured.columns
    assert "previous_period_income" in featured.columns


def test_training_script_can_run_on_tiny_fixture():
    work = scratch_dir()
    fixture = work / "monthly_forecast_dataset.csv"
    rows = []
    for group in ["u1", "u2"]:
        for month in range(1, 11):
            rows.append({
                "source": "fixture",
                "user_id": group,
                "period": f"2026-{month:02d}",
                "year": 2026,
                "month": month,
                "expense_total": 1000 + month * 80 + (150 if month in {7, 8} else 0),
                "expense_transaction_count": 5 + month,
                "category_count": 3,
                "income_total": 3200,
                "top_category": "Food",
                "top_category_amount": 600,
                "top_category_share": 0.55,
                "holiday_flag": int(month in {1, 11, 12}),
                "vacation_flag": int(month in {7, 8}),
            })
    try:
        pd.DataFrame(rows).to_csv(fixture, index=False)
        featured = load_featured_dataset(Path(fixture), min_group_rows=4)
        model, metrics, predictions = train_and_evaluate(featured)
    finally:
        cleanup(work)

    assert model is not None
    assert metrics["selected_model"]
    assert metrics["train_rows"] > 0
    assert metrics["test_rows"] > 0
    assert not predictions.empty


def test_forecast_endpoint_works_with_authenticated_user(client, auth_headers, monkeypatch):
    work = scratch_dir()
    monkeypatch.setattr(forecasting, "MODEL_PATH", work / "missing.joblib")
    monkeypatch.setattr(forecasting, "SCHEMA_PATH", work / "missing.json")
    clear_artifact_cache()

    try:
        for offset, amount in enumerate([1000, 1150, 1300, 1500]):
            year, month = month_delta(2026, 1, offset)
            client.post("/api/transactions", headers=auth_headers, json={"type": "income", "category": "Income", "amount": 3000, "date": f"{year}-{month:02d}-01"})
            client.post("/api/transactions", headers=auth_headers, json={"type": "expense", "category": "Food", "amount": amount, "date": f"{year}-{month:02d}-03"})

        response = client.get("/api/forecast", headers=auth_headers)
    finally:
        cleanup(work)

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["predicted_expense"] > 0
