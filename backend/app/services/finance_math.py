from collections import defaultdict
from datetime import date, timedelta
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


def budget_period_range(budget, today: date | None = None) -> tuple[date | None, date | None]:
    if getattr(budget, "start_date", None) and getattr(budget, "end_date", None):
        return budget.start_date, budget.end_date

    today = today or date.today()
    period = (getattr(budget, "period", None) or "monthly").lower()
    if period == "weekly":
        start = today - timedelta(days=today.weekday())
        return start, start + timedelta(days=6)
    if period == "yearly":
        return date(today.year, 1, 1), date(today.year, 12, 31)

    return date(today.year, today.month, 1), date(today.year + (today.month // 12), (today.month % 12) + 1, 1) - timedelta(days=1)


def _in_budget_period(transaction, budget, today: date | None = None) -> bool:
    start, end = budget_period_range(budget, today)
    tx_date = getattr(transaction, "transaction_date", None)
    if tx_date is None:
        return False
    return (start is None or tx_date >= start) and (end is None or tx_date <= end)


def calculate_budget_usage(budget, transactions, today: date | None = None) -> dict:
    expenses = sum(
        _amount(t.amount)
        for t in transactions
        if t.type == "expense"
        and t.category.lower() == budget.category.lower()
        and _in_budget_period(t, budget, today)
    )
    limit = _amount(budget.limit_amount)
    percent = (expenses / limit * Decimal("100")) if limit > 0 else Decimal("0")
    start, end = budget_period_range(budget, today)
    return {
        "spent": _float(expenses),
        "remaining": _float(max(limit - expenses, Decimal("0"))),
        "usage_percent": round(float(percent), 2),
        "usagePercent": round(float(percent), 2),
        "period_start": start.isoformat() if start else None,
        "period_end": end.isoformat() if end else None,
        "periodStart": start.isoformat() if start else None,
        "periodEnd": end.isoformat() if end else None,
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
