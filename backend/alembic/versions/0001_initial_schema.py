"""initial schema

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-05-19
"""
from alembic import op
import sqlalchemy as sa

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table("users",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("full_name", sa.String(255), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("preferred_currency", sa.String(3), nullable=False, server_default="USD"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_table("transactions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("category", sa.String(120), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("description", sa.Text),
        sa.Column("merchant", sa.String(255)),
        sa.Column("transaction_date", sa.Date, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("amount > 0", name="ck_transactions_amount_positive"),
        sa.CheckConstraint("type in ('income', 'expense')", name="ck_transactions_type"),
    )
    op.create_index("ix_transactions_user_id", "transactions", ["user_id"])
    op.create_index("ix_transactions_user_date", "transactions", ["user_id", "transaction_date"])
    op.create_index("ix_transactions_user_category", "transactions", ["user_id", "category"])
    op.create_table("budgets",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("category", sa.String(120), nullable=False),
        sa.Column("limit_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("period", sa.String(20), nullable=False, server_default="monthly"),
        sa.Column("alert", sa.Numeric(5, 2), nullable=False, server_default="80"),
        sa.Column("start_date", sa.Date),
        sa.Column("end_date", sa.Date),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("limit_amount > 0", name="ck_budgets_limit_positive"),
        sa.CheckConstraint("period in ('weekly', 'monthly', 'custom', 'yearly')", name="ck_budgets_period"),
    )
    op.create_index("ix_budgets_user_id", "budgets", ["user_id"])
    op.create_table("financial_goals",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("target_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("current_amount", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("target_date", sa.Date),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("target_amount > 0", name="ck_goals_target_positive"),
        sa.CheckConstraint("current_amount >= 0", name="ck_goals_current_nonnegative"),
        sa.CheckConstraint("status in ('active', 'completed', 'paused')", name="ck_goals_status"),
    )
    op.create_index("ix_financial_goals_user_id", "financial_goals", ["user_id"])
    op.create_table("bills",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("due_day", sa.Integer, nullable=False),
        sa.Column("category", sa.String(120)),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("amount > 0", name="ck_bills_amount_positive"),
        sa.CheckConstraint("due_day between 1 and 31", name="ck_bills_due_day"),
    )
    op.create_index("ix_bills_user_id", "bills", ["user_id"])
    op.create_table("bill_payments",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("bill_id", sa.String(36), sa.ForeignKey("bills.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("paid_month", sa.Integer, nullable=False),
        sa.Column("paid_year", sa.Integer, nullable=False),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("bill_id", "paid_month", "paid_year", name="uq_bill_month_year"),
        sa.CheckConstraint("paid_month between 1 and 12", name="ck_bill_payments_month"),
    )
    op.create_index("ix_bill_payments_user_id", "bill_payments", ["user_id"])
    op.create_table("debts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("creditor_name", sa.String(255), nullable=False),
        sa.Column("total_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("remaining_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("interest_rate", sa.Numeric(7, 3), nullable=False, server_default="0"),
        sa.Column("minimum_payment", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("due_date", sa.Date),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("total_amount > 0", name="ck_debts_total_positive"),
        sa.CheckConstraint("remaining_amount >= 0", name="ck_debts_remaining_nonnegative"),
    )
    op.create_index("ix_debts_user_id", "debts", ["user_id"])
    op.create_table("debt_payments",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("debt_id", sa.String(36), sa.ForeignKey("debts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("payment_date", sa.Date, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("amount > 0", name="ck_debt_payments_amount_positive"),
    )
    op.create_index("ix_debt_payments_user_id", "debt_payments", ["user_id"])
    op.create_table("net_worth_items",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("item_name", sa.String(255), nullable=False),
        sa.Column("item_type", sa.String(20), nullable=False),
        sa.Column("value_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("recorded_date", sa.Date, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("value_amount > 0", name="ck_net_worth_value_positive"),
        sa.CheckConstraint("item_type in ('asset', 'liability')", name="ck_net_worth_type"),
    )
    op.create_index("ix_net_worth_items_user_id", "net_worth_items", ["user_id"])
    op.create_table("recommendations",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("recommendation_type", sa.String(120), nullable=False), sa.Column("title", sa.String(255), nullable=False), sa.Column("message", sa.Text, nullable=False), sa.Column("severity", sa.String(20), nullable=False), sa.Column("evidence", sa.JSON), sa.Column("generated_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_recommendations_user_id", "recommendations", ["user_id"])
    op.create_table("forecasts",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("forecast_month", sa.Integer, nullable=False), sa.Column("forecast_year", sa.Integer, nullable=False), sa.Column("predicted_expense", sa.Numeric(12, 2)), sa.Column("model_type", sa.String(80), nullable=False, server_default="calendar_aware_random_forest"), sa.Column("status", sa.String(40), nullable=False), sa.Column("details", sa.JSON), sa.Column("generated_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_forecasts_user_id", "forecasts", ["user_id"])
    op.create_table("reports",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("report_type", sa.String(20), nullable=False), sa.Column("period_start", sa.Date, nullable=False), sa.Column("period_end", sa.Date, nullable=False), sa.Column("file_path", sa.Text), sa.Column("summary", sa.JSON), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_reports_user_id", "reports", ["user_id"])
    op.create_table("ai_chat_messages",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender", sa.String(20), nullable=False), sa.Column("message", sa.Text, nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_ai_chat_messages_user_id", "ai_chat_messages", ["user_id"])


def downgrade() -> None:
    for table in ["ai_chat_messages", "reports", "forecasts", "recommendations", "net_worth_items", "debt_payments", "debts", "bill_payments", "bills", "financial_goals", "budgets", "transactions", "users"]:
        op.drop_table(table)
