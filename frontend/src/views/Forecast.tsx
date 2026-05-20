import React, { useEffect, useState } from "react";
import { Loader2, RefreshCw, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { authFetch } from "../lib/api";

interface ForecastProps { theme: "dark" | "light" }

type ForecastResponse = {
  status: "ok" | "insufficient_data";
  model_type: string;
  predicted_expense?: number | null;
  predictedExpense?: number | null;
  forecast_month?: number;
  forecast_year?: number;
  trend_direction?: string;
  history?: Array<{ month: string; expense: number }>;
  baselines?: {
    last_period_expense?: number | null;
    moving_average_expense?: number | null;
    momentum_adjusted_expense?: number | null;
  };
  model_details?: { estimator?: string; training_periods?: number; handles?: string[] };
  message: string;
};

export default function Forecast({ theme }: ForecastProps) {
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isDark = theme === "dark";
  const c = {
    bg: isDark ? "bg-[#09090B]" : "bg-gray-50",
    card: isDark ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200 shadow-sm",
    inner: isDark ? "bg-[#27272A]/30 border-[#27272A]" : "bg-gray-50 border-gray-100",
    text: isDark ? "text-[#FAFAFA]" : "text-gray-900",
    sub: isDark ? "text-[#A1A1AA]" : "text-gray-500",
    muted: isDark ? "text-[#71717A]" : "text-gray-400",
  };

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await authFetch("/api/forecast");
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || data.error || "Failed to load forecast");
      setForecast(data);
    } catch (err: any) {
      setError(err.message || "Failed to load forecast");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const prediction = forecast?.predicted_expense ?? forecast?.predictedExpense ?? null;
  const trend = forecast?.trend_direction || "stable";
  const TrendIcon = trend === "increasing" ? TrendingUp : trend === "decreasing" ? TrendingDown : Minus;
  const trendColor = trend === "increasing" ? "text-yellow-400" : trend === "decreasing" ? "text-emerald-400" : "text-blue-400";

  return (
    <div className={`flex-1 overflow-y-auto px-6 py-6 ${c.bg}`}>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`text-2xl font-bold ${c.text}`}>Spending Forecast</h1>
            <p className={`text-sm mt-1 ${c.sub}`}>Calendar-aware nonlinear forecast from spending patterns and seasonal signals.</p>
          </div>
          <button onClick={load} className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-all cursor-pointer border-none">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>

        <div className={`${c.card} border rounded-2xl p-6`}>
          {loading && <div className="flex justify-center py-12"><Loader2 className={`w-6 h-6 animate-spin ${c.muted}`} /></div>}
          {!loading && error && <p className="text-sm text-red-400 text-center py-8">{error}</p>}
          {!loading && !error && forecast && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-xs uppercase tracking-wider ${c.muted}`}>Forecast Status</p>
                  <h2 className={`text-xl font-bold mt-1 ${forecast.status === "ok" ? c.text : "text-yellow-400"}`}>
                    {forecast.status === "ok" ? "Forecast Ready" : "Insufficient Data"}
                  </h2>
                </div>
                <div className={`${c.inner} border rounded-2xl p-4 text-right min-w-[180px]`}>
                  <p className={`text-xs ${c.muted}`}>Predicted Expense</p>
                  <p className={`text-2xl font-bold ${c.text}`}>{prediction === null ? "--" : `$${Number(prediction).toFixed(2)}`}</p>
                </div>
              </div>
              <p className={`text-sm leading-relaxed ${c.sub}`}>{forecast.message}</p>
              {forecast.status === "ok" && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <div className={`${c.inner} border rounded-2xl p-4 flex items-center gap-3`}>
                    <TrendIcon className={`w-5 h-5 ${trendColor}`} />
                    <div>
                      <p className={`text-sm font-semibold capitalize ${c.text}`}>{trend} trend</p>
                      <p className={`text-xs ${c.muted}`}>Model: {forecast.model_type}</p>
                    </div>
                  </div>
                  <div className={`${c.inner} border rounded-2xl p-4`}>
                    <p className={`text-xs ${c.muted}`}>Last-period baseline</p>
                    <p className={`text-lg font-semibold ${c.text}`}>
                      {forecast.baselines?.last_period_expense == null ? "--" : `$${Number(forecast.baselines.last_period_expense).toFixed(2)}`}
                    </p>
                  </div>
                  <div className={`${c.inner} border rounded-2xl p-4`}>
                    <p className={`text-xs ${c.muted}`}>Moving-average baseline</p>
                    <p className={`text-lg font-semibold ${c.text}`}>
                      {forecast.baselines?.moving_average_expense == null ? "--" : `$${Number(forecast.baselines.moving_average_expense).toFixed(2)}`}
                    </p>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(forecast.history || []).map(row => (
                  <div key={row.month} className={`${c.inner} border rounded-xl p-3`}>
                    <p className={`text-xs ${c.muted}`}>{row.month}</p>
                    <p className={`text-lg font-semibold ${c.text}`}>${Number(row.expense).toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
