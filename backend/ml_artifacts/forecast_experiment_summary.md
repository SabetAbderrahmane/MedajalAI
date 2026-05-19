# Forecast Experiment Summary

Selected runtime model: `extra_trees_log_target`
Selected pipeline: `direct_total`
Selected config: `min6_winsorized`
Selected dataset scope: `clean_personal_plus_synthetic`
Selected training sources: `personal_finance_dataset, synthetic_finance_dataset`
Excluded from selected runtime artifact: `budgetwise_finance_dataset, personal_finance_tracker_dataset`

## Selected Metrics

| Model | MAE | RMSE | MAPE | WAPE | sMAPE | Approx Accuracy |
|---|---:|---:|---:|---:|---:|---:|
| extra_trees_log_target | 845.84 | 1220.81 | 8.59% | 8.63% | 8.91% | 91.41% |
| random_forest | 1058.21 | 1390.94 | 15.02% | 10.79% | 15.14% | 84.98% |
| tuned_calendar_aware_random_forest | 1011.2 | 1358.63 | 12.46% | 10.32% | 12.83% | 87.54% |
| extra_trees | 869.78 | 1229.71 | 8.97% | 8.87% | 9.16% | 91.03% |
| gradient_boosting | 923.91 | 1294.38 | 10.58% | 9.42% | 11.05% | 89.42% |
| last_period_baseline | 1744.4 | 2789.18 | 20.95% | 17.79% | 19.76% | 79.05% |
| moving_average_baseline | 1402.33 | 2148.71 | 19.9% | 14.3% | 19.35% | 80.1% |

## Source-Specific Selected Model Metrics

| Slice | Rows | MAE | RMSE | MAPE | WAPE | sMAPE | Approx Accuracy |
|---|---:|---:|---:|---:|---:|---:|---:|
| all_sources_combined | 63 | 1163.45 | 1941.21 | 38.96% | 24.17% | 27.03% | 61.04% |
| personal_finance_dataset_only | 7 | 1382.15 | 1777.18 | 8.57% | 8.8% | 8.66% | 91.43% |
| budgetwise_only | 6 | 4076.85 | 4980.24 | 131.47% | 56.89% | 54.49% | 0.0% |
| synthetic_only | 6 | 383.77 | 507.8 | 12.26% | 13.16% | 13.38% | 87.74% |
| public_transaction_level_datasets_only | 13 | 2625.86 | 3626.03 | 65.29% | 22.32% | 29.81% | 34.71% |
| excluding_personal_finance_tracker_dataset | 19 | 1917.83 | 3012.89 | 48.55% | 21.38% | 24.62% | 51.45% |
| excluding_budgetwise | 57 | 856.77 | 1246.65 | 29.23% | 18.76% | 24.14% | 70.77% |
| clean_personal_plus_synthetic | 13 | 921.36 | 1348.95 | 10.27% | 9.4% | 10.84% | 89.73% |
| public_clean_only | 7 | 1382.15 | 1777.18 | 8.57% | 8.8% | 8.66% | 91.43% |

## Algorithms Compared

- Last-period baseline
- Moving-average baseline
- RandomForestRegressor
- Tuned calendar-aware RandomForestRegressor
- ExtraTreesRegressor
- GradientBoostingRegressor
- HistGradientBoostingRegressor when usable
- Category-level summed forecasting as an alternative pipeline

## Interpretation

The runtime forecast now uses a hybrid architecture: deterministic recurring fixed expenses, variable spending history, seasonal/calendar adjustment, user-history adjustment, and a pretrained lightweight tree-based fallback when user history is sufficient.

BudgetWise is retained as a noisy stress-test source rather than hidden. Its poor performance indicates structural incompatibility/noise in that slice, so it should not be used to claim clean personal-finance prediction quality.

The model reached over 85% approximate accuracy on clean/controlled evaluation slices, but the combined noisy dataset achieved about 61% accuracy. Therefore, the forecasting system is treated as a decision-support prototype rather than a production-grade exact predictor.

Recommended thesis wording: Medajal AI uses a lightweight nonlinear calendar-aware machine-learning forecasting model with deterministic recurring-expense decomposition and baseline fallbacks. The model is evaluated honestly across clean, synthetic, mixed, and noisy stress-test slices.

These are prototype evaluation results on public plus synthetic data. They should not be presented as production-grade financial prediction accuracy.
