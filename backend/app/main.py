from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import get_settings
from app.core.errors import install_error_handlers
from app.routers import auth, bills, budgets, chat, dashboard, debts, forecasts, goals, health, net_worth, recommendations, reports, transactions, users


settings = get_settings()
app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
install_error_handlers(app)

api = settings.api_prefix
app.include_router(health.router, prefix=api)
app.include_router(auth.router, prefix=api)
app.include_router(users.router, prefix=api)
app.include_router(transactions.router, prefix=api)
app.include_router(budgets.router, prefix=api)
app.include_router(goals.router, prefix=api)
app.include_router(bills.router, prefix=api)
app.include_router(debts.router, prefix=api)
app.include_router(net_worth.router, prefix=api)
app.include_router(dashboard.router, prefix=api)
app.include_router(recommendations.router, prefix=api)
app.include_router(forecasts.router, prefix=api)
app.include_router(chat.router, prefix=api)
app.include_router(reports.router, prefix=api)
