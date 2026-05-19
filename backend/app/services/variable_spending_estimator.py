from __future__ import annotations

from collections import defaultdict
from decimal import Decimal

from .recurring_expense_estimator import is_fixed_recurring_candidate


def _amount(value) -> Decimal:
    return Decimal(str(value or 0))


def estimate_variable_spending(transactions, *, baselines: dict, pretrained_prediction: float | None = None, fixed_estimate: float = 0.0) -> dict:
    category_months: dict[str, dict[str, Decimal]] = defaultdict(lambda: defaultdict(Decimal))
    for tx in transactions:
        if getattr(tx, "type", None) != "expense":
            continue
        category = getattr(tx, "category", None) or "Other"
        if is_fixed_recurring_candidate(category, getattr(tx, "description", None), getattr(tx, "merchant", None)):
            continue
        tx_date = getattr(tx, "transaction_date", None)
        if tx_date is None:
            continue
        month_key = f"{tx_date.year:04d}-{tx_date.month:02d}"
        category_months[category][month_key] += _amount(getattr(tx, "amount", 0))

    components: list[dict] = []
    category_total = Decimal("0")
    for category, months in sorted(category_months.items()):
        if not months:
            continue
        values = [amount for _, amount in sorted(months.items())[-3:]]
        estimate = sum(values, Decimal("0")) / Decimal(len(values))
        if estimate <= 0:
            continue
        category_total += estimate
        components.append({
            "category": category,
            "amount": round(float(estimate), 2),
            "method": "category_rolling_3_average",
            "observed_months": len(months),
        })

    if category_total > 0:
        rolling_estimate = float(category_total)
        estimator = "category_rolling_average"
    else:
        moving_average = float(baselines.get("moving_average_expense") or 0.0)
        rolling_estimate = max(0.0, moving_average - float(fixed_estimate or 0.0))
        estimator = "moving_average_minus_fixed"

    if pretrained_prediction is not None and pretrained_prediction > 0:
        pretrained_variable = max(0.0, float(pretrained_prediction) - float(fixed_estimate or 0.0))
        estimate = (rolling_estimate * 0.45) + (pretrained_variable * 0.55)
        estimator = f"{estimator}_blended_with_pretrained"
    else:
        estimate = rolling_estimate

    return {
        "variable_expense_estimate": round(float(max(estimate, 0.0)), 2),
        "variable_components": components,
        "estimator_used": estimator,
    }
