import React, { useEffect, useState } from "react";
import { BarChart2, TrendingUp, TrendingDown, DollarSign, ArrowUpRight } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend
} from "recharts";
import { authFetch } from "../lib/api";

interface SpendingAnalyticsProps { theme: "dark" | "light" }
type RangeKey = "7d" | "30d" | "90d" | "all";

const CATEGORY_COLORS: Record<string, string> = {
  Housing: "#6366f1", Food: "#f97316", Transport: "#3b82f6",
  Entertainment: "#ec4899", Utilities: "#14b8a6", Shopping: "#a855f7",
  Income: "#22c55e", Healthcare: "#f43f5e", Other: "#71717A",
};

export default function SpendingAnalytics({ theme }: SpendingAnalyticsProps) {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [selectedRange, setSelectedRange] = useState<RangeKey>("30d");

  const loadTransactions = () => {
    authFetch("/api/data").then(r => r.json()).then(d => setTransactions(d.transactions || []));
  };

  useEffect(() => {
    loadTransactions();
    window.addEventListener("medajal:transactions-changed", loadTransactions);
    return () => window.removeEventListener("medajal:transactions-changed", loadTransactions);
  }, []);

  const rangeDays: Record<Exclude<RangeKey, "all">, number> = { "7d": 7, "30d": 30, "90d": 90 };
  const filteredTransactions = transactions.filter(t => {
    if (selectedRange === "all") return true;
    const txDate = new Date(t.transaction_date || t.date);
    if (Number.isNaN(txDate.getTime())) return false;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - rangeDays[selectedRange] + 1);
    return txDate >= start;
  });

  // --- Category breakdown ---
  const categoryMap: Record<string, number> = {};
  filteredTransactions.forEach(t => {
    if (t.category !== "Income") {
      categoryMap[t.category] = (categoryMap[t.category] || 0) + Math.abs(Number(t.amount));
    }
  });
  const categoryData = Object.entries(categoryMap)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // --- Monthly spending (last 6 months) ---
  const monthlyMap: Record<string, { spending: number; income: number }> = {};
  filteredTransactions.forEach(t => {
    const d = new Date(t.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (!monthlyMap[key]) monthlyMap[key] = { spending: 0, income: 0 };
    if (t.category === "Income") monthlyMap[key].income += Math.abs(Number(t.amount));
    else monthlyMap[key].spending += Math.abs(Number(t.amount));
  });
  const monthlyData = Object.entries(monthlyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([key, val]) => {
      const [, m] = key.split("-");
      const monthName = new Date(0, parseInt(m) - 1).toLocaleString("en", { month: "short" });
      return { month: monthName, ...val };
    });

  // --- Top merchants ---
  const merchantMap: Record<string, number> = {};
  filteredTransactions.filter(t => t.category !== "Income").forEach(t => {
    merchantMap[t.merchant] = (merchantMap[t.merchant] || 0) + Math.abs(Number(t.amount));
  });
  const topMerchants = Object.entries(merchantMap)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  const totalSpend = categoryData.reduce((s, c) => s + c.value, 0);
  const totalIncome = filteredTransactions.filter(t => t.category === "Income").reduce((s, t) => s + Math.abs(Number(t.amount)), 0);
  const savings = totalIncome - totalSpend;
  const savingsRate = totalIncome > 0 ? (savings / totalIncome) * 100 : 0;

  const tooltipStyle = {
    backgroundColor: theme === "dark" ? "#18181B" : "#fff",
    border: `1px solid ${theme === "dark" ? "#27272A" : "#e5e7eb"}`,
    borderRadius: 8, fontSize: 12,
    color: theme === "dark" ? "#FAFAFA" : "#111",
  };

  const c = {
    bg: theme === "dark" ? "bg-[#09090B]" : "bg-gray-50",
    card: theme === "dark" ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200 shadow-sm",
    text: theme === "dark" ? "text-[#FAFAFA]" : "text-gray-900",
    sub: theme === "dark" ? "text-[#71717A]" : "text-gray-400",
    muted: theme === "dark" ? "text-[#A1A1AA]" : "text-gray-500",
    axis: theme === "dark" ? "#71717A" : "#9ca3af",
    grid: theme === "dark" ? "#27272A" : "#f3f4f6",
    rangeActive: "bg-blue-600 text-white",
    rangeIdle: theme === "dark" ? "bg-[#27272A]/40 text-[#A1A1AA] hover:text-white" : "bg-gray-100 text-gray-500 hover:text-gray-900",
  };

  return (
    
    <div className={`flex-1 overflow-y-auto px-6 py-6 ${c.bg}`}>
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className={`text-2xl font-bold ${c.text}`}>Spending Analytics</h1>
            <p className={`text-sm mt-1 ${c.sub}`}>Deep insights into your spending patterns.</p>
          </div>
          <div className="flex gap-1.5">
            {(["7d", "30d", "90d", "all"] as RangeKey[]).map(range => (
              <button
                key={range}
                onClick={() => setSelectedRange(range)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border-none cursor-pointer ${selectedRange === range ? c.rangeActive : c.rangeIdle}`}
              >
                {range === "all" ? "All" : range.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-4 gap-4">
          {[
            { label: "Total Spent", value: `$${totalSpend.toFixed(2)}`, icon: TrendingDown, color: "text-red-400" },
            { label: "Total Income", value: `$${totalIncome.toFixed(2)}`, icon: TrendingUp, color: "text-emerald-400" },
            { label: "Net Savings", value: `$${Math.abs(savings).toFixed(2)}`, icon: DollarSign, color: savings >= 0 ? "text-emerald-400" : "text-red-400" },
            { label: "Savings Rate", value: `${savingsRate.toFixed(1)}%`, icon: ArrowUpRight, color: savingsRate >= 20 ? "text-emerald-400" : savingsRate >= 10 ? "text-yellow-400" : "text-red-400" },
          ].map(s => (
            <div key={s.label} className={`${c.card} border rounded-2xl p-4`}>
              <div className="flex items-center justify-between mb-2">
                <p className={`text-xs ${c.muted}`}>{s.label}</p>
                <s.icon className={`w-4 h-4 ${s.color}`} />
              </div>
              <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* Monthly spending chart */}
        <div className={`${c.card} border rounded-2xl p-5`}>
          <h2 className={`text-sm font-semibold mb-4 ${c.text}`}>Monthly Overview</h2>
          {monthlyData.length === 0
            ? <p className={`text-sm text-center py-10 ${c.sub}`}>No transaction data yet.</p>
            : <ResponsiveContainer width="100%" height={220}>
                <BarChart data={monthlyData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: c.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: c.axis, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`$${Number(v).toFixed(2)}`]} />
                  <Legend wrapperStyle={{ fontSize: 11, color: c.axis }} />
                  <Bar dataKey="income" name="Income" fill="#22c55e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="spending" name="Spending" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
          }
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Category breakdown */}
          <div className={`${c.card} border rounded-2xl p-5`}>
            <h2 className={`text-sm font-semibold mb-4 ${c.text}`}>By Category</h2>
            {categoryData.length === 0
              ? <p className={`text-sm text-center py-10 ${c.sub}`}>No data yet.</p>
              : <>
                  <ResponsiveContainer width="100%" height={150}>
                    <PieChart>
                      <Pie data={categoryData} dataKey="value" innerRadius={40} outerRadius={65} paddingAngle={2}>
                        {categoryData.map((c, i) => <Cell key={i} fill={CATEGORY_COLORS[c.name] || "#71717A"} />)}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`$${Number(v).toFixed(2)}`]} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-2 mt-3">
                    {categoryData.slice(0, 5).map(cat => (
                      <div key={cat.name} className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: CATEGORY_COLORS[cat.name] || "#71717A" }} />
                        <span className={`text-xs flex-1 ${c.text}`}>{cat.name}</span>
                        <span className={`text-xs ${c.muted}`}>{((cat.value / totalSpend) * 100).toFixed(0)}%</span>
                        <span className={`text-xs font-medium ${c.text}`}>${cat.value.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </>
            }
          </div>

          {/* Top merchants */}
          <div className={`${c.card} border rounded-2xl p-5`}>
            <h2 className={`text-sm font-semibold mb-4 ${c.text}`}>Top Merchants</h2>
            {topMerchants.length === 0
              ? <p className={`text-sm text-center py-10 ${c.sub}`}>No data yet.</p>
              : <div className="space-y-3">
                  {topMerchants.map(([name, amount], i) => {
                    const pct = (amount / (topMerchants[0][1] || 1)) * 100;
                    return (
                      <div key={name}>
                        <div className="flex justify-between mb-1">
                          <span className={`text-xs font-medium truncate max-w-[140px] ${c.text}`}>
                            <span className={`${c.sub} mr-1.5`}>#{i + 1}</span>{name}
                          </span>
                          <span className={`text-xs font-semibold ${c.text}`}>${amount.toFixed(2)}</span>
                        </div>
                        <div className={`h-1.5 rounded-full ${theme === "dark" ? "bg-[#27272A]" : "bg-gray-200"}`}>
                          <div className="h-full rounded-full bg-blue-500 transition-all duration-500"
                            style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
            }
          </div>
        </div>
      </div>
    </div>
  );
}
