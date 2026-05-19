import httpx
from app.core.config import get_settings


def build_summarized_context(dashboard: dict, recommendations: list[dict], forecast: dict) -> dict:
    return {
        "totals": {
            "income": dashboard.get("total_income", 0),
            "expenses": dashboard.get("total_expenses", 0),
            "balance": dashboard.get("balance", 0),
            "savings_rate": dashboard.get("savings_rate", 0),
        },
        "top_categories": dashboard.get("category_breakdown", [])[:5],
        "budget_alerts": [b for b in dashboard.get("budget_progress", []) if b.get("usage_percent", 0) >= 80],
        "forecast": forecast,
        "recommendations": recommendations[:5],
    }


def deterministic_reply(message: str, context: dict) -> str:
    recs = context.get("recommendations") or []
    totals = context.get("totals") or {}
    if recs:
        first = recs[0]
        return (
            "AI is unavailable. Based on your current data, your main alert is "
            f"**{first['title']}**. {first['message']}\n\n"
            f"Current snapshot: income ${totals.get('income', 0):.2f}, expenses ${totals.get('expenses', 0):.2f}, "
            f"balance ${totals.get('balance', 0):.2f}, savings rate {totals.get('savings_rate', 0):.1f}%."
        )
    return "AI is unavailable. Your current records do not show urgent issues; keep logging transactions to improve advice quality."


async def chat_reply(message: str, context: dict) -> dict:
    settings = get_settings()
    if settings.ai_provider.lower() in {"none", ""} or not settings.ai_api_key:
        return {"reply": deterministic_reply(message, context), "response": deterministic_reply(message, context), "source": "deterministic_fallback", "fallback": True}

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                settings.ai_base_url,
                headers={"Authorization": f"Bearer {settings.ai_api_key}", "Content-Type": "application/json"},
                json={
                    "model": settings.ai_model,
                    "messages": [
                        {"role": "system", "content": f"You are Medajal AI. Use this summarized financial context only: {context}"},
                        {"role": "user", "content": message},
                    ],
                },
            )
            response.raise_for_status()
            data = response.json()
            reply = data.get("choices", [{}])[0].get("message", {}).get("content")
            if not reply:
                raise ValueError("AI provider returned no message")
            return {"reply": reply, "response": reply, "source": "ai", "fallback": False}
    except Exception:
        reply = deterministic_reply(message, context)
        return {"reply": reply, "response": reply, "source": "deterministic_fallback", "fallback": True}
