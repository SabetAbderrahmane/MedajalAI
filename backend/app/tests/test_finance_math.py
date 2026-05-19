from datetime import date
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
