from datetime import date
from .finance_math import (
    calculate_budget_usage,
    calculate_category_breakdown,
    calculate_debt_pressure,
    calculate_savings_rate,
    calculate_total_expenses,
    calculate_total_income,
)
from .forecasting import generate_forecast


def _rec(key: str, title: str, message: str, severity: str, evidence: dict | None = None) -> dict:
    return {
        "id": key,
        "type": key,
        "recommendation_type": key,
        "title": title,
        "message": message,
        "severity": severity,
        "evidence": evidence or {},
        "generated_at": date.today().isoformat(),
    }


def generate_recommendations(transactions, budgets, bills, bill_payments, debts) -> list[dict]:
    recommendations: list[dict] = []
    income = calculate_total_income(transactions)
    expenses = calculate_total_expenses(transactions)
    savings_rate = calculate_savings_rate(income, expenses)

    for budget in budgets:
        usage = calculate_budget_usage(budget, transactions)
        if usage["usage_percent"] >= 100:
            recommendations.append(_rec(
                f"budget-exceeded-{budget.id}",
                f"{budget.category} budget exceeded",
                f"You have used {usage['usage_percent']:.0f}% of your {budget.category} budget.",
                "critical",
                {"category": budget.category, **usage},
            ))
        elif usage["usage_percent"] >= 80:
            recommendations.append(_rec(
                f"budget-warning-{budget.id}",
                f"{budget.category} budget is near its limit",
                f"You have used {usage['usage_percent']:.0f}% of your {budget.category} budget before the period ends.",
                "warning",
                {"category": budget.category, **usage},
            ))

    if income > 0 and savings_rate < 10:
        recommendations.append(_rec("low-savings-rate", "Low savings rate", f"Your savings rate is {savings_rate:.1f}%. Aim to keep it above 10% for stability.", "warning", {"savings_rate": savings_rate}))
    if expenses > income and income > 0:
        recommendations.append(_rec("negative-balance", "Expenses exceed income", "Your expenses are currently higher than your income for this period.", "critical", {"income": income, "expenses": expenses}))

    debt_pressure = calculate_debt_pressure(income, debts)
    if debt_pressure > 30:
        recommendations.append(_rec("high-debt-pressure", "High debt pressure", f"Minimum debt payments use {debt_pressure:.1f}% of income.", "warning", {"debt_pressure": debt_pressure}))

    today = date.today()
    paid_keys = {(p.bill_id, p.paid_month, p.paid_year) for p in bill_payments}
    for bill in bills:
        if not bill.is_active or (bill.id, today.month, today.year) in paid_keys:
            continue
        days_until = bill.due_day - today.day
        if 0 <= days_until <= 7:
            recommendations.append(_rec(
                f"upcoming-bill-{bill.id}",
                f"{bill.name} is due soon",
                f"{bill.name} is due in {days_until} day{'s' if days_until != 1 else ''}.",
                "info" if days_until > 2 else "warning",
                {"bill_id": bill.id, "due_day": bill.due_day, "days_until": days_until},
            ))

    breakdown = calculate_category_breakdown(transactions)
    if breakdown and breakdown[0]["percent"] > 40:
        top = breakdown[0]
        severity = "warning" if income <= 0 or savings_rate < 20 else "info"
        recommendations.append(_rec("category-concentration", f"{top['category']} dominates spending", f"{top['category']} accounts for {top['percent']:.0f}% of expenses.", severity, top))

    forecast = generate_forecast(transactions)
    if forecast["status"] == "ok" and forecast.get("recent_average") and forecast["predicted_expense"] > forecast["recent_average"] * 1.15:
        recommendations.append(_rec("forecast-increase", "Forecasted spending increase", "Next month's predicted expenses are more than 15% above the recent average.", "warning", forecast))

    has_warning_or_critical = any(rec["severity"] in {"warning", "critical"} for rec in recommendations)
    if income > 0 and expenses < income and not has_warning_or_critical:
        recommendations.append(_rec(
            "healthy-finance",
            "Healthy financial position",
            "Your current spending is within a healthy range compared with your income.",
            "info",
            {"income": income, "expenses": expenses, "savings_rate": savings_rate},
        ))
    elif not recommendations:
        recommendations.append(_rec("healthy-finance", "Healthy financial position", "No major budget, savings, debt, or bill risks were detected from your current records.", "info", {}))
    return recommendations
