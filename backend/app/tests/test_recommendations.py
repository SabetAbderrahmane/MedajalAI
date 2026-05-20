from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from app.services.recommendation_engine import generate_recommendations


def tx(kind, amount, category):
    return SimpleNamespace(type=kind, amount=Decimal(str(amount)), category=category, transaction_date=date.today())


def dated_tx(kind, amount, category, tx_date):
    return SimpleNamespace(type=kind, amount=Decimal(str(amount)), category=category, transaction_date=tx_date)


def budget(category, limit, id="b1", period="monthly"):
    return SimpleNamespace(id=id, category=category, limit_amount=Decimal(str(limit)), period=period, start_date=None, end_date=None)


def test_budget_warning_and_exceeded_trigger():
    recs = generate_recommendations([tx("expense", 85, "Food")], [budget("Food", 100)], [], [], [])
    assert any(r["recommendation_type"].startswith("budget-warning") for r in recs)
    recs = generate_recommendations([tx("expense", 120, "Food")], [budget("Food", 100)], [], [], [])
    assert any(r["recommendation_type"].startswith("budget-exceeded") for r in recs)


def test_budget_exceeded_recommendation_uses_applicable_budget_period():
    today = date.today()
    previous_month = date(today.year - 1, 12, 15) if today.month == 1 else date(today.year, today.month - 1, 15)
    recs = generate_recommendations(
        [dated_tx("expense", 120, "Food", previous_month)],
        [budget("Food", 100)],
        [],
        [],
        [],
    )
    assert not any(r["recommendation_type"].startswith("budget-exceeded") for r in recs)

    recs = generate_recommendations(
        [dated_tx("expense", 120, "Food", today)],
        [budget("Food", 100)],
        [],
        [],
        [],
    )
    assert any(r["recommendation_type"].startswith("budget-exceeded") for r in recs)


def test_low_savings_and_healthy():
    recs = generate_recommendations([tx("income", 1000, "Income"), tx("expense", 950, "Food")], [], [], [], [])
    assert any(r["recommendation_type"] == "low-savings-rate" for r in recs)
    healthy = generate_recommendations([tx("income", 3000, "Income"), tx("expense", 500, "Food"), tx("expense", 300, "Transport")], [], [], [], [])
    assert any(r["recommendation_type"] == "healthy-finance" for r in healthy)
