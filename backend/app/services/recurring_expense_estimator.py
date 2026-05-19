from __future__ import annotations

from collections import defaultdict
from decimal import Decimal
from typing import Any


FIXED_CATEGORY_KEYWORDS = (
    "rent",
    "mortgage",
    "utility",
    "utilities",
    "electric",
    "water",
    "internet",
    "insurance",
    "subscription",
    "subscriptions",
    "bill",
    "bills",
    "debt",
    "loan",
)


def _money(value: Any) -> float:
    return round(float(Decimal(str(value or 0))), 2)


def is_fixed_recurring_candidate(category: str | None, description: str | None = None, merchant: str | None = None) -> bool:
    text = " ".join(value or "" for value in [category, description, merchant]).lower()
    return any(keyword in text for keyword in FIXED_CATEGORY_KEYWORDS)


def estimate_fixed_recurring_expenses(transactions, bills=None, debts=None) -> dict:
    bills = bills or []
    debts = debts or []
    components: list[dict] = []
    total = Decimal("0")

    for bill in bills:
        if getattr(bill, "is_active", True):
            amount = Decimal(str(getattr(bill, "amount", 0) or 0))
            if amount > 0:
                total += amount
                components.append({
                    "source": "bill",
                    "name": getattr(bill, "name", "Recurring bill"),
                    "category": getattr(bill, "category", None) or "Bills",
                    "amount": _money(amount),
                })

    for debt in debts:
        amount = Decimal(str(getattr(debt, "minimum_payment", 0) or 0))
        if amount > 0:
            total += amount
            components.append({
                "source": "debt_minimum_payment",
                "name": getattr(debt, "creditor_name", "Debt payment"),
                "category": "Debt",
                "amount": _money(amount),
            })

    monthly_patterns: dict[str, dict[str, Decimal]] = defaultdict(lambda: defaultdict(Decimal))
    for tx in transactions:
        if getattr(tx, "type", None) != "expense":
            continue
        category = getattr(tx, "category", None) or "Other"
        description = getattr(tx, "description", None)
        merchant = getattr(tx, "merchant", None)
        if not is_fixed_recurring_candidate(category, description, merchant):
            continue
        tx_date = getattr(tx, "transaction_date", None)
        if tx_date is None:
            continue
        key_name = category.strip() or "Recurring expense"
        month_key = f"{tx_date.year:04d}-{tx_date.month:02d}"
        monthly_patterns[key_name][month_key] += Decimal(str(getattr(tx, "amount", 0) or 0))

    for category, months in monthly_patterns.items():
        if len(months) < 2:
            continue
        recent_values = [amount for _, amount in sorted(months.items())[-3:]]
        estimate = sum(recent_values, Decimal("0")) / Decimal(len(recent_values))
        if estimate <= 0:
            continue
        total += estimate
        components.append({
            "source": "repeated_transaction_pattern",
            "name": category,
            "category": category,
            "amount": _money(estimate),
            "observed_months": len(months),
        })

    if components:
        note = "Estimated from active bills, debt minimum payments, and repeated fixed-category transactions."
    else:
        note = "No clear recurring fixed expenses were detected; fixed component is estimated as zero."

    return {
        "fixed_expense_estimate": _money(total),
        "fixed_components": components,
        "confidence_note": note,
    }
