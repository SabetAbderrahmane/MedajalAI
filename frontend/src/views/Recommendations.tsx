import React, { useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle, Info, Loader2, RefreshCw } from "lucide-react";
import { authFetch } from "../lib/api";

interface RecommendationsProps { theme: "dark" | "light" }

type Recommendation = {
  id: string;
  recommendation_type?: string;
  type?: string;
  title: string;
  message: string;
  severity: "info" | "warning" | "critical";
  evidence?: Record<string, unknown>;
};

export default function Recommendations({ theme }: RecommendationsProps) {
  const [items, setItems] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isDark = theme === "dark";
  const c = {
    bg: isDark ? "bg-[#09090B]" : "bg-gray-50",
    card: isDark ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200 shadow-sm",
    text: isDark ? "text-[#FAFAFA]" : "text-gray-900",
    sub: isDark ? "text-[#A1A1AA]" : "text-gray-500",
    muted: isDark ? "text-[#71717A]" : "text-gray-400",
    row: isDark ? "bg-[#27272A]/30 border-[#27272A]" : "bg-gray-50 border-gray-100",
  };

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await authFetch("/api/recommendations");
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || data.error || "Failed to load recommendations");
      setItems(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || "Failed to load recommendations");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    window.addEventListener("medajal:transactions-changed", load);
    return () => window.removeEventListener("medajal:transactions-changed", load);
  }, []);

  const config = {
    critical: { icon: AlertCircle, color: "text-red-400", label: "Critical" },
    warning: { icon: AlertTriangle, color: "text-yellow-400", label: "Warning" },
    info: { icon: Info, color: "text-blue-400", label: "Info" },
  };

  return (
    <div className={`flex-1 overflow-y-auto px-6 py-6 ${c.bg}`}>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`text-2xl font-bold ${c.text}`}>Recommendations</h1>
            <p className={`text-sm mt-1 ${c.sub}`}>Explainable rules based on your budgets, bills, debts, and spending.</p>
          </div>
          <button onClick={load} className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-all cursor-pointer border-none">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>

        <div className={`${c.card} border rounded-2xl overflow-hidden`}>
          {loading && <div className="flex justify-center py-12"><Loader2 className={`w-6 h-6 animate-spin ${c.muted}`} /></div>}
          {!loading && error && <p className="text-sm text-red-400 px-5 py-8 text-center">{error}</p>}
          {!loading && !error && items.length === 0 && (
            <div className={`flex flex-col items-center justify-center py-12 ${c.sub}`}>
              <CheckCircle className="w-10 h-10 mb-3 opacity-40" />
              <p className="text-sm">No recommendations yet.</p>
            </div>
          )}
          {!loading && !error && items.map(item => {
            const meta = config[item.severity] || config.info;
            const Icon = meta.icon;
            return (
              <div key={item.id} className={`px-5 py-4 border-b last:border-0 ${isDark ? "border-[#27272A]" : "border-gray-100"}`}>
                <div className="flex items-start gap-3">
                  <div className={`${c.row} border rounded-xl p-2 flex-shrink-0`}>
                    <Icon className={`w-4 h-4 ${meta.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h2 className={`text-sm font-semibold ${c.text}`}>{item.title}</h2>
                      <span className={`text-[10px] font-semibold uppercase ${meta.color}`}>{meta.label}</span>
                    </div>
                    <p className={`text-sm leading-relaxed ${c.sub}`}>{item.message}</p>
                    <p className={`text-[11px] mt-2 ${c.muted}`}>{item.recommendation_type || item.type}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
