from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from datetime import date

import numpy as np
import pandas as pd

try:
    import joblib
except Exception:  # pragma: no cover - used only when dependency is missing.
    joblib = None

try:
    from sklearn.ensemble import RandomForestRegressor
except Exception:  # pragma: no cover - exercised only when dependency is missing.
    RandomForestRegressor = None

from .forecast_features import (
    FEATURE_COLUMNS,
    MIN_HISTORY_PERIODS,
    add_no_leakage_features,
    build_baselines,
    build_monthly_from_transactions,
    build_next_feature_vector,
    monthly_history,
    next_month,
)
from .recurring_expense_estimator import estimate_fixed_recurring_expenses
from .variable_spending_estimator import estimate_variable_spending


BACKEND_DIR = Path(__file__).resolve().parents[2]
ARTIFACT_DIR = BACKEND_DIR / "ml_artifacts"
MODEL_PATH = ARTIFACT_DIR / "forecast_model.joblib"
SCHEMA_PATH = ARTIFACT_DIR / "forecast_feature_schema.json"

DYNAMIC_MODEL_TYPE = "calendar_aware_random_forest"
PRETRAINED_MODEL_TYPE = "pretrained_calendar_aware_random_forest"
HYBRID_MODEL_TYPE = "hybrid_pretrained_calendar_aware_forecast"


def _trend(prediction: float, recent_average: float | None) -> str:
    if not recent_average or recent_average <= 0:
        return "stable"
    if prediction > recent_average * 1.05:
        return "increasing"
    if prediction < recent_average * 0.95:
        return "decreasing"
    return "stable"


@lru_cache(maxsize=1)
def _load_pretrained_artifact() -> tuple[object, dict] | None:
    if joblib is None or not MODEL_PATH.exists() or not SCHEMA_PATH.exists():
        return None
    with SCHEMA_PATH.open("r", encoding="utf-8") as f:
        schema = json.load(f)
    feature_columns = schema.get("feature_columns") or []
    if feature_columns != FEATURE_COLUMNS:
        raise ValueError("Forecast artifact feature schema does not match runtime feature order.")
    return joblib.load(MODEL_PATH), schema


def _predict_pretrained(monthly, forecast_year: int, forecast_month: int) -> tuple[float, dict, str] | None:
    artifact = _load_pretrained_artifact()
    if artifact is None:
        return None
    model, schema = artifact
    feature_vector = build_next_feature_vector(monthly, forecast_year, forecast_month, schema["feature_columns"])
    x = pd.DataFrame([[feature_vector[column] for column in schema["feature_columns"]]], columns=schema["feature_columns"])
    raw_prediction = float(model.predict(x)[0])
    prediction = np.expm1(raw_prediction) if schema.get("target_transform") == "log1p" else raw_prediction
    prediction = max(float(prediction), 0.0)
    return prediction, {
        "estimator": schema.get("selected_estimator", "pretrained_model"),
        "artifact": str(MODEL_PATH),
        "schema": str(SCHEMA_PATH),
        "training_rows": schema.get("training_rows"),
        "feature_schema_version": schema.get("schema_version"),
    }, schema.get("model_type", PRETRAINED_MODEL_TYPE)


def _predict_dynamic(monthly, forecast_year: int, forecast_month: int) -> tuple[float, dict] | None:
    if RandomForestRegressor is None:
        return None
    featured = add_no_leakage_features(monthly, keep_missing_target=False)
    if len(featured) < MIN_HISTORY_PERIODS:
        return None
    x_train = featured[FEATURE_COLUMNS].astype(float)
    y_train = featured["expense_total"].astype(float)
    model = RandomForestRegressor(
        n_estimators=250,
        random_state=42,
        min_samples_leaf=1,
        max_features="sqrt",
        n_jobs=1,
    )
    model.fit(x_train, y_train)
    feature_vector = build_next_feature_vector(monthly, forecast_year, forecast_month, FEATURE_COLUMNS)
    next_frame = pd.DataFrame([[feature_vector[column] for column in FEATURE_COLUMNS]], columns=FEATURE_COLUMNS)
    prediction = max(float(model.predict(next_frame)[0]), 0.0)
    return prediction, {
        "estimator": "dynamic_random_forest",
        "training_periods": int(len(featured)),
        "artifact_fallback": True,
    }


def _fallback_prediction(baselines: dict, reason: str) -> tuple[float, dict]:
    prediction = baselines.get("momentum_adjusted_expense") or baselines.get("moving_average_expense") or baselines.get("last_period_expense") or 0.0
    return float(prediction), {
        "estimator": "baseline_fallback",
        "fallback_reason": reason,
    }


def _history_tier(history_count: int) -> str:
    if history_count < MIN_HISTORY_PERIODS:
        return "less_than_3_months"
    if history_count < 6:
        return "3_to_6_months"
    if history_count < 12:
        return "6_to_12_months"
    return "12_plus_months"


def _seasonal_adjustment(forecast_month: int, baselines: dict) -> float:
    base = float(baselines.get("moving_average_expense") or 0.0)
    if base <= 0:
        return 0.0
    if forecast_month in {1, 11, 12}:
        return round(base * 0.04, 2)
    if forecast_month in {7, 8}:
        return round(base * 0.03, 2)
    return 0.0


def _user_history_adjustment(baselines: dict) -> float:
    moving_average = float(baselines.get("moving_average_expense") or 0.0)
    momentum = float(baselines.get("momentum_adjusted_expense") or moving_average)
    if moving_average <= 0:
        return 0.0
    raw = momentum - moving_average
    limit = moving_average * 0.15
    return round(max(-limit, min(limit, raw)), 2)


def _hybrid_prediction(
    *,
    tier: str,
    baselines: dict,
    fixed: dict,
    variable: dict,
    forecast_month: int,
    pretrained_prediction: float | None,
) -> tuple[float, dict]:
    fixed_estimate = float(fixed["fixed_expense_estimate"])
    variable_estimate = float(variable["variable_expense_estimate"])
    seasonal = _seasonal_adjustment(forecast_month, baselines)
    history_adjustment = _user_history_adjustment(baselines)
    component_total = max(0.0, fixed_estimate + variable_estimate + seasonal + history_adjustment)
    moving_average = float(baselines.get("moving_average_expense") or component_total)

    if tier == "3_to_6_months":
        prediction = moving_average or component_total
        estimator = "moving_average_baseline_with_component_breakdown"
    elif pretrained_prediction is not None and tier == "6_to_12_months":
        prediction = (float(pretrained_prediction) * 0.60) + (component_total * 0.40)
        estimator = "pretrained_model_blended_with_fixed_variable_components"
    elif pretrained_prediction is not None:
        prediction = (component_total * 0.55) + (float(pretrained_prediction) * 0.45)
        estimator = "full_hybrid_fixed_variable_pretrained"
    else:
        prediction = component_total or moving_average
        estimator = "component_baseline_without_pretrained_artifact"

    components = {
        "fixed_recurring_expenses": fixed,
        "variable_spending": variable,
        "seasonal_adjustment": round(float(seasonal), 2),
        "user_history_adjustment": round(float(history_adjustment), 2),
    }
    return max(float(prediction), 0.0), {"hybrid_estimator": estimator, "forecast_components": components}


def _ok_response(
    *,
    prediction: float,
    model_type: str,
    forecast_year: int,
    forecast_month: int,
    history: list[dict],
    baselines: dict,
    model_details: dict,
    forecast_components: dict | None = None,
    history_tier: str | None = None,
    pretrained_artifact_used: bool = False,
    uncertainty_note: str | None = None,
    data_quality_note: str | None = None,
) -> dict:
    recent_average = baselines.get("moving_average_expense")
    trend = _trend(prediction, recent_average)
    prediction = round(float(prediction), 2)
    model_details = {
        **model_details,
        "handles": [
            "calendar_cycles",
            "holiday_or_vacation_flags",
            "lagged_expense_history",
            "rolling_averages",
            "lagged_income_and_category_mix",
            "baseline_comparison",
        ],
    }
    if model_type == HYBRID_MODEL_TYPE:
        readable = "hybrid fixed/variable calendar-aware"
    elif model_type == "pretrained_calendar_aware_gradient_boosting":
        readable = "pretrained calendar-aware Gradient Boosting"
    elif model_type == "pretrained_calendar_aware_extra_trees":
        readable = "pretrained calendar-aware Extra Trees"
    elif model_type == PRETRAINED_MODEL_TYPE:
        readable = "pretrained calendar-aware Random Forest"
    else:
        readable = "calendar-aware Random Forest"
    payload = {
        "status": "ok",
        "model_type": model_type,
        "predicted_expense": prediction,
        "predictedExpense": prediction,
        "forecast_month": forecast_month,
        "forecast_year": forecast_year,
        "trend_direction": trend,
        "history": history,
        "recent_average": recent_average,
        "baselines": baselines,
        "baseline_last_period_expense": baselines.get("last_period_expense"),
        "baseline_moving_average_expense": baselines.get("moving_average_expense"),
        "features_used": FEATURE_COLUMNS,
        "model_details": model_details,
        "message": f"{readable} forecasting indicates spending is trending {trend}.",
    }
    if forecast_components is not None:
        payload["forecast_components"] = forecast_components
    if history_tier is not None:
        payload["history_tier"] = history_tier
    payload["pretrained_artifact_used"] = bool(pretrained_artifact_used)
    payload["uncertainty_note"] = uncertainty_note or "Forecasts are decision-support estimates and may change as spending behavior changes."
    payload["data_quality_note"] = data_quality_note or "Accuracy depends on consistent transaction categories, enough user history, and complete recurring bill records."
    return payload


def generate_forecast(transactions, bills=None, debts=None, today: date | None = None) -> dict:
    today = today or date.today()
    monthly = build_monthly_from_transactions(transactions)
    history = monthly_history(monthly)
    baselines = build_baselines(monthly)
    tier = _history_tier(len(history))

    if len(history) < MIN_HISTORY_PERIODS:
        return {
            "status": "insufficient_data",
            "model_type": PRETRAINED_MODEL_TYPE,
            "predicted_expense": None,
            "predictedExpense": None,
            "history": history,
            "baselines": baselines,
            "features_used": FEATURE_COLUMNS,
            "model_details": {"estimator": "insufficient_data"},
            "history_tier": tier,
            "pretrained_artifact_used": False,
            "forecast_components": None,
            "uncertainty_note": "Less than three months of expense history is not enough for a responsible forecast.",
            "data_quality_note": "Add at least three months of income and expense transactions before relying on prediction output.",
            "message": "At least three months of expense history are required to generate a calendar-aware forecast.",
        }

    forecast_year, forecast_month = next_month(today.year, today.month)
    prediction: float
    details: dict
    model_type = PRETRAINED_MODEL_TYPE
    fixed = estimate_fixed_recurring_expenses(transactions, bills=bills, debts=debts)
    pretrained_prediction = None
    pretrained_details: dict | None = None
    pretrained_model_type = PRETRAINED_MODEL_TYPE

    if tier != "3_to_6_months":
        try:
            pretrained = _predict_pretrained(monthly, forecast_year, forecast_month)
        except Exception as exc:
            pretrained = None
            pretrained_error = f"{type(exc).__name__}: {exc}"
        else:
            pretrained_error = None
    else:
        pretrained = None
        pretrained_error = "history_tier_uses_moving_average_baseline"

    if pretrained is not None:
        pretrained_prediction, pretrained_details, pretrained_model_type = pretrained
        variable = estimate_variable_spending(
            transactions,
            baselines=baselines,
            pretrained_prediction=pretrained_prediction,
            fixed_estimate=fixed["fixed_expense_estimate"],
        )
        prediction, hybrid = _hybrid_prediction(
            tier=tier,
            baselines=baselines,
            fixed=fixed,
            variable=variable,
            forecast_month=forecast_month,
            pretrained_prediction=pretrained_prediction,
        )
        details = {
            **pretrained_details,
            **hybrid,
            "estimator": hybrid["hybrid_estimator"],
            "pretrained_estimator": pretrained_details.get("estimator"),
            "pretrained_model_type": pretrained_model_type,
            "pretrained_raw_prediction": round(float(pretrained_prediction), 2),
        }
        model_type = HYBRID_MODEL_TYPE
    else:
        dynamic = None
        dynamic_error = None
        if tier != "3_to_6_months":
            try:
                dynamic = _predict_dynamic(monthly, forecast_year, forecast_month)
            except Exception as exc:
                dynamic = None
                dynamic_error = f"{type(exc).__name__}: {exc}"

        if dynamic is not None:
            dynamic_prediction, dynamic_details = dynamic
            variable = estimate_variable_spending(
                transactions,
                baselines=baselines,
                pretrained_prediction=dynamic_prediction,
                fixed_estimate=fixed["fixed_expense_estimate"],
            )
            prediction, hybrid = _hybrid_prediction(
                tier=tier,
                baselines=baselines,
                fixed=fixed,
                variable=variable,
                forecast_month=forecast_month,
                pretrained_prediction=dynamic_prediction,
            )
            details = {
                **dynamic_details,
                **hybrid,
                "estimator": hybrid["hybrid_estimator"],
                "dynamic_raw_prediction": round(float(dynamic_prediction), 2),
            }
            model_type = HYBRID_MODEL_TYPE
            if pretrained_error:
                details["pretrained_artifact_error"] = pretrained_error
        else:
            reason = dynamic_error or pretrained_error or "model_artifact_missing"
            variable = estimate_variable_spending(
                transactions,
                baselines=baselines,
                pretrained_prediction=None,
                fixed_estimate=fixed["fixed_expense_estimate"],
            )
            prediction, hybrid = _hybrid_prediction(
                tier=tier,
                baselines=baselines,
                fixed=fixed,
                variable=variable,
                forecast_month=forecast_month,
                pretrained_prediction=None,
            )
            fallback_prediction, fallback_details = _fallback_prediction(baselines, reason)
            if prediction <= 0:
                prediction = fallback_prediction
            details = {
                **fallback_details,
                **hybrid,
                "estimator": hybrid["hybrid_estimator"],
            }
            model_type = DYNAMIC_MODEL_TYPE

    return _ok_response(
        prediction=prediction,
        model_type=model_type,
        forecast_year=forecast_year,
        forecast_month=forecast_month,
        history=history,
        baselines=baselines,
        model_details=details,
        forecast_components=details.get("forecast_components"),
        history_tier=tier,
        pretrained_artifact_used=pretrained_prediction is not None,
        uncertainty_note="Hybrid forecast combines deterministic recurring expenses, variable spending history, calendar seasonality, and a lightweight pretrained model when enough history exists.",
        data_quality_note="BudgetWise-style noisy data is treated as a stress-test in evaluation; runtime quality depends on clean PostgreSQL user transactions and consistent categories.",
    )
