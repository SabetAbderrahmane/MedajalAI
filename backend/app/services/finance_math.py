from collections import defaultdict
from datetime import date
from decimal import Decimal


def _amount(value) -> Decimal:
    return Decimal(str(value or 0))


def _float(value) -> float:
    return round(float(value or 0), 2)


def calculate_total_income(transactions) -> float:
    return _float(sum(_amount(t.amount) for t in transactions if t.type == "income"))


def calculate_total_expenses(transactions) -> float:
    return _float(sum(_amount(t.amount) for t in transactions if t.type == "expense"))


def calculate_balance(transactions) -> float:
    income = Decimal(str(calculate_total_income(transactions)))
    expenses = Decimal(str(calculate_total_expenses(transactions)))
    return _float(income - expenses)


def calculate_savings_rate(income, expenses) -> float:
    income = _amount(income)
    expenses = _amount(expenses)
    if income <= 0:
        return 0.0
    return round(float(((income - expenses) / income) * Decimal("100")), 2)


def calculate_category_breakdown(transactions) -> list[dict]:
    totals: dict[str, Decimal] = defaultdict(Decimal)
    for transaction in transactions:
        if transaction.type == "expense":
            totals[transaction.category] += _amount(transaction.amount)
    total = sum(totals.values(), Decimal("0"))
    return [
        {
            "category": category,
            "name": category,
            "amount": _float(amount),
            "value": _float(amount),
            "percent": round(float(amount / total * Decimal("100")), 2) if total > 0 else 0,
        }
        for category, amount in sorted(totals.items(), key=lambda item: item[1], reverse=True)
    ]


def calculate_budget_usage(budget, transactions) -> dict:
    expenses = sum(
        _amount(t.amount)
        for t in transactions
        if t.type == "expense" and t.category.lower() == budget.category.lower()
    )
    limit = _amount(budget.limit_amount)
    percent = (expenses / limit * Decimal("100")) if limit > 0 else Decimal("0")
    return {
        "spent": _float(expenses),
        "remaining": _float(max(limit - expenses, Decimal("0"))),
        "usage_percent": round(float(percent), 2),
        "usagePercent": round(float(percent), 2),
    }


def calculate_monthly_totals(transactions) -> list[dict]:
    totals: dict[str, dict[str, Decimal]] = defaultdict(lambda: {"income": Decimal("0"), "expense": Decimal("0")})
    for transaction in transactions:
        key = transaction.transaction_date.strftime("%Y-%m")
        totals[key][transaction.type] += _amount(transaction.amount)
    return [
        {
            "month": month,
            "income": _float(values["income"]),
            "expense": _float(values["expense"]),
            "spending": _float(values["expense"]),
        }
        for month, values in sorted(totals.items())
    ]


def calculate_debt_pressure(income, debts) -> float:
    income = _amount(income)
    if income <= 0:
        return 0.0
    minimums = sum(_amount(debt.minimum_payment) for debt in debts)
    return round(float((minimums / income) * Decimal("100")), 2)


def calculate_net_worth(items) -> dict:
    assets = sum(_amount(item.value_amount) for item in items if item.item_type == "asset")
    liabilities = sum(_amount(item.value_amount) for item in items if item.item_type == "liability")
    net_worth = assets - liabilities
    return {
        "total_assets": _float(assets),
        "total_liabilities": _float(liabilities),
        "net_worth": _float(net_worth),
        "totalAssets": _float(assets),
        "totalLiabilities": _float(liabilities),
        "netWorth": _float(net_worth),
    }
