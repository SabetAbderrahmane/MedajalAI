from __future__ import annotations

import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.append(str(BACKEND_DIR))
sys.path.append(str(Path(__file__).resolve().parent))

from app.services.forecast_features import FEATURE_COLUMNS  # noqa: E402
from train_forecast_model import (  # noqa: E402
    ExperimentConfig,
    METRICS_OUTPUT,
    MODEL_OUTPUT,
    PREDICTIONS_OUTPUT,
    SCHEMA_OUTPUT,
    apply_training_stability_filter,
    combined_monthly_dataset,
    metrics_for,
    prepare_direct_features,
    time_based_split,
)


def parse_config(name: str | None) -> ExperimentConfig:
    if not name:
        return ExperimentConfig(6)
    min_part = name.split("_", 1)[0]
    min_periods = int(min_part.replace("min", ""))
    winsorized = "winsorized" in name
    stable = None
    for part in name.split("_"):
        if part.startswith("stable"):
            stable = float(part.replace("stable", ""))
    return ExperimentConfig(min_periods, winsorized, stable)


def main() -> None:
    if not MODEL_OUTPUT.exists() or not SCHEMA_OUTPUT.exists():
        raise FileNotFoundError("Missing forecast artifact. Run scripts/train_forecast_model.py first.")

    with SCHEMA_OUTPUT.open("r", encoding="utf-8") as f:
        schema = json.load(f)
    if schema.get("feature_columns") != FEATURE_COLUMNS:
        raise RuntimeError("Saved feature schema does not match runtime FEATURE_COLUMNS.")

    if METRICS_OUTPUT.exists():
        with METRICS_OUTPUT.open("r", encoding="utf-8") as f:
            metrics = json.load(f)
    else:
        metrics = {
            "model_type": schema.get("model_type", "pretrained_calendar_aware_model"),
            "selected_model": schema.get("selected_estimator"),
            "target": "monthly expense_total",
            "dataset_statement": "Public plus synthetic prototype personal finance data.",
            "runtime_statement": "Runtime app forecasts use authenticated user PostgreSQL transaction history to build the same no-leakage feature vector.",
            "accuracy_caution": "Prototype evaluation evidence only; not proof of production-grade financial prediction accuracy.",
            "feature_columns": FEATURE_COLUMNS,
        }

    model = joblib.load(MODEL_OUTPUT)
    selected_config = parse_config(metrics.get("selected_config"))
    monthly = combined_monthly_dataset()
    selected_sources = metrics.get("selected_training_sources") or schema.get("selected_training_sources")
    if selected_sources:
        monthly = monthly[monthly["source"].isin(selected_sources)].copy()
    featured = prepare_direct_features(monthly, selected_config)
    train_df, test_df = time_based_split(featured)
    train_df, test_df, stability_filter = apply_training_stability_filter(
        train_df,
        test_df,
        max_train_baseline_mape=selected_config.max_train_baseline_mape,
    )
    x_test = test_df[FEATURE_COLUMNS].astype(float)
    y_test = test_df["expense_total"].astype(float)
    raw_prediction = model.predict(x_test)
    if schema.get("target_transform") == "log1p":
        raw_prediction = np.expm1(raw_prediction)
    model_prediction = pd.Series(raw_prediction).clip(lower=0)
    last_period = test_df["previous_period_expense"].clip(lower=0)
    moving_average = test_df["rolling_3_period_average"].clip(lower=0)

    predictions = test_df[[
        "source",
        "user_id",
        "period",
        "year",
        "month",
        "expense_total",
        "previous_period_expense",
        "rolling_3_period_average",
    ]].copy()
    predictions["selected_model_prediction"] = model_prediction
    predictions["last_period_baseline"] = last_period
    predictions["moving_average_baseline"] = moving_average
    predictions.to_csv(PREDICTIONS_OUTPUT, index=False)

    artifact_evaluation = {
        "evaluation_type": "artifact_re_evaluation",
        "train_rows": int(len(train_df)),
        "test_rows": int(len(test_df)),
        "total_featured_rows": int(len(featured)),
        "unique_groups": int(featured[["source", "user_id"]].drop_duplicates().shape[0]),
        "feature_columns": FEATURE_COLUMNS,
        "selected_config": selected_config.name,
        "selected_training_sources": selected_sources or "all_sources",
        "training_stability_filter": stability_filter,
        "metrics": {
            "selected_model": metrics_for(y_test, model_prediction),
            "last_period_baseline": metrics_for(y_test, last_period),
            "moving_average_baseline": metrics_for(y_test, moving_average),
        },
        "notes": [
            "Evaluation uses the persisted artifact and the same runtime feature schema.",
            "Direct current-month leakage features are excluded by FEATURE_COLUMNS.",
        ],
    }

    metrics["artifact_re_evaluation"] = artifact_evaluation
    with METRICS_OUTPUT.open("w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2, ensure_ascii=False)

    print("Forecast model evaluation complete.")
    print(f"Metrics: {METRICS_OUTPUT}")
    print(f"Predictions: {PREDICTIONS_OUTPUT}")
    print(json.dumps(artifact_evaluation, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
