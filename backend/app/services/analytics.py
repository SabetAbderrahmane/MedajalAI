from datetime import date
from .finance_math import calculate_budget_usage, calculate_category_breakdown, calculate_monthly_totals


def build_analytics(transactions, budgets) -> dict:
    category_breakdown = calculate_category_breakdown(transactions)
    monthly_trend = calculate_monthly_totals(transactions)
    top_categories = category_breakdown[:5]
    budget_usage = [dict({"id": b.id, "category": b.category, "limit_amount": float(b.limit_amount)}, **calculate_budget_usage(b, transactions)) for b in budgets]
    return {
        "category_breakdown": category_breakdown,
        "categoryBreakdown": category_breakdown,
        "monthly_trend": monthly_trend,
        "monthlyTrend": monthly_trend,
        "budget_usage": budget_usage,
        "budgetUsage": budget_usage,
        "top_categories": top_categories,
        "topCategories": top_categories,
        "daily_spending": [],
        "weekly_spending": [],
    }
