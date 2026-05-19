from datetime import date
from pathlib import Path
import sys

sys.path.append(str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import Bill, Budget, Debt, FinancialGoal, NetWorthItem, Transaction, User


DEMO_EMAIL = "demo@medajal.ai"
DEMO_PASSWORD = "password123"


def month_delta(year: int, month: int, offset: int) -> tuple[int, int]:
    idx = (year * 12 + month - 1) + offset
    return idx // 12, idx % 12 + 1


def main() -> None:
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
        if not user:
            user = User(full_name="Demo User", email=DEMO_EMAIL, password_hash=hash_password(DEMO_PASSWORD), preferred_currency="USD")
            db.add(user)
            db.commit()
            db.refresh(user)

        # Reset demo-owned records for deterministic defense data.
        for model in [Transaction, Budget, FinancialGoal, Bill, Debt, NetWorthItem]:
            for row in db.scalars(select(model).where(model.user_id == user.id)).all():
                db.delete(row)
        db.commit()

        today = date.today()
        base_year, base_month = month_delta(today.year, today.month, -13)
        expense_series = [1450, 1525, 1680, 1590, 1750, 2050, 2380, 1820, 1900, 2140, 2650, 2250, 2425, 2720]
        categories = [
            ("Food", 520),
            ("Transport", 260),
            ("Shopping", 380),
            ("Utilities", 210),
            ("Entertainment", 160),
        ]
        for offset, total in enumerate(expense_series):
            year, month = month_delta(base_year, base_month, offset)
            db.add(Transaction(user_id=user.id, type="income", category="Income", amount=3200, merchant="Salary", description="Monthly salary", transaction_date=date(year, month, 1)))
            month_categories = list(categories)
            if month in {7, 8}:
                month_categories.append(("Travel", 520))
            if month in {11, 12, 1}:
                month_categories.append(("Holiday", 480))
            scale = total / sum(amount for _, amount in month_categories)
            for index, (category, amount) in enumerate(month_categories, start=3):
                description = f"{category} spending"
                if category == "Travel":
                    description = "Vacation travel spending"
                if category == "Holiday":
                    description = "Holiday family spending"
                db.add(Transaction(user_id=user.id, type="expense", category=category, amount=round(amount * scale, 2), merchant=f"{category} Merchant", description=description, transaction_date=date(year, month, min(index * 3, 25))))

        db.add_all([
            Budget(user_id=user.id, category="Food", limit_amount=620, period="monthly", alert=80),
            Budget(user_id=user.id, category="Shopping", limit_amount=350, period="monthly", alert=80),
            Budget(user_id=user.id, category="Transport", limit_amount=300, period="monthly", alert=80),
            FinancialGoal(user_id=user.id, title="Emergency Fund", target_amount=5000, current_amount=1250, status="active"),
            FinancialGoal(user_id=user.id, title="Laptop Upgrade", target_amount=1800, current_amount=900, status="active"),
            Bill(user_id=user.id, name="Internet", amount=75, due_day=min(today.day + 3, 28), category="Utilities"),
            Bill(user_id=user.id, name="Insurance", amount=140, due_day=28, category="Insurance"),
            Debt(user_id=user.id, creditor_name="Credit Card", total_amount=4200, remaining_amount=3100, interest_rate=21.5, minimum_payment=160),
            Debt(user_id=user.id, creditor_name="Student Loan", total_amount=9000, remaining_amount=7200, interest_rate=5.5, minimum_payment=120),
            NetWorthItem(user_id=user.id, item_name="Bank Account", item_type="asset", value_amount=2500, recorded_date=today),
            NetWorthItem(user_id=user.id, item_name="Investments", item_type="asset", value_amount=4200, recorded_date=today),
            NetWorthItem(user_id=user.id, item_name="Credit Card", item_type="liability", value_amount=3100, recorded_date=today),
        ])
        db.commit()
        print(f"Seeded demo user: {DEMO_EMAIL} / {DEMO_PASSWORD}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
