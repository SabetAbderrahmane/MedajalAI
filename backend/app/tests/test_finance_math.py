from datetime import date, timedelta
from decimal import Decimal
from types import SimpleNamespace
from app.services.finance_math import (
    calculate_balance,
    calculate_budget_usage,
    calculate_category_breakdown,
    calculate_debt_pressure,
    calculate_net_worth,
    calculate_savings_rate,
    calculate_total_expenses,
    calculate_total_income,
)


def tx(kind, amount, category="Food"):
    return SimpleNamespace(type=kind, amount=Decimal(str(amount)), category=category, transaction_date=date.today())


def dated_tx(kind, amount, category, tx_date):
    return SimpleNamespace(type=kind, amount=Decimal(str(amount)), category=category, transaction_date=tx_date)


def test_finance_math_totals_and_balance():
    transactions = [tx("income", 3000, "Income"), tx("expense", 800, "Food"), tx("expense", 200, "Transport")]
    assert calculate_total_income(transactions) == 3000
    assert calculate_total_expenses(transactions) == 1000
    assert calculate_balance(transactions) == 2000
    assert calculate_savings_rate(3000, 1000) == 66.67


def test_budget_usage_and_category_breakdown():
    transactions = [tx("expense", 80, "Food"), tx("expense", 20, "Food"), tx("expense", 50, "Transport")]
    budget = SimpleNamespace(category="Food", limit_amount=Decimal("200"))
    usage = calculate_budget_usage(budget, transactions)
    assert usage["spent"] == 100
    assert usage["remaining"] == 100
    assert usage["usage_percent"] == 50
    assert calculate_category_breakdown(transactions)[0]["category"] == "Food"


def test_budget_usage_counts_only_current_month_for_monthly_budget():
    today = date(2026, 5, 20)
    transactions = [
        dated_tx("expense", 250, "Food", date(2026, 4, 25)),
        dated_tx("expense", 75, "Food", date(2026, 5, 2)),
        dated_tx("expense", 25, "Food", date(2026, 5, 19)),
    ]
    budget = SimpleNamespace(category="Food", limit_amount=Decimal("200"), period="monthly", start_date=None, end_date=None)

    usage = calculate_budget_usage(budget, transactions, today=today)

    assert usage["spent"] == 100
    assert usage["remaining"] == 100
    assert usage["usage_percent"] == 50


def test_budget_usage_respects_weekly_and_explicit_ranges():
    today = date(2026, 5, 20)
    weekly_budget = SimpleNamespace(category="Food", limit_amount=Decimal("100"), period="weekly", start_date=None, end_date=None)
    transactions = [
        dated_tx("expense", 80, "Food", today - timedelta(days=7)),
        dated_tx("expense", 45, "Food", today),
    ]
    assert calculate_budget_usage(weekly_budget, transactions, today=today)["spent"] == 45

    custom_budget = SimpleNamespace(category="Food", limit_amount=Decimal("100"), period="monthly", start_date=date(2026, 5, 1), end_date=date(2026, 5, 10))
    assert calculate_budget_usage(custom_budget, transactions, today=today)["spent"] == 0


def test_debt_pressure_and_net_worth():
    debts = [SimpleNamespace(minimum_payment=Decimal("200")), SimpleNamespace(minimum_payment=Decimal("100"))]
    assert calculate_debt_pressure(1000, debts) == 30
    items = [
        SimpleNamespace(item_type="asset", value_amount=Decimal("1000")),
        SimpleNamespace(item_type="liability", value_amount=Decimal("250")),
    ]
    worth = calculate_net_worth(items)
    assert worth["total_assets"] == 1000
    assert worth["total_liabilities"] == 250
    assert worth["net_worth"] == 750
