import React, { useState, useEffect } from "react";
import { TrendingUp, Plus, Trash2, Building2, Car, Landmark, PiggyBank, Home, AlertCircle } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { authFetch } from "../lib/api";

interface NWEntry { id: string; label: string; type: "asset" | "liability"; amount: number }
interface NetWorthProps { theme: "dark" | "light" }

const ASSET_COLORS = ["#3b82f6","#6366f1","#8b5cf6","#a855f7","#ec4899"];
const LIAB_COLORS  = ["#ef4444","#f97316","#f59e0b","#84cc16","#14b8a6"];

const assetIcons: Record<string, any> = {
  "Bank Account": PiggyBank, "Real Estate": Home, "Investments": TrendingUp,
  "Vehicle": Car, "Business": Building2, "Other": Landmark,
};

export default function NetWorth({ theme }: NetWorthProps) {
  const [entries, setEntries] = useState<NWEntry[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ label: "Bank Account", type: "asset" as "asset" | "liability", amount: "" });

  useEffect(() => { authFetch("/api/net-worth").then(r => r.json()).then(setEntries); }, []);

  async function addEntry(e: React.FormEvent) {
    e.preventDefault();
    const res = await authFetch("/api/net-worth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, amount: parseFloat(form.amount) }),
    });
    const entry = await res.json();
    setEntries(p => [...p, entry]);
    setForm({ label: "Bank Account", type: "asset", amount: "" });
    setShowForm(false);
  }

  async function deleteEntry(id: string) {
    await authFetch(`/api/net-worth/${id}`, { method: "DELETE" });
    setEntries(p => p.filter(e => e.id !== id));
  }

  const assets = entries.filter(e => e.type === "asset");
  const liabilities = entries.filter(e => e.type === "liability");
  const totalAssets = assets.reduce((s, e) => s + Number(e.amount), 0);
  const totalLiabilities = liabilities.reduce((s, e) => s + Number(e.amount), 0);
  const netWorth = totalAssets - totalLiabilities;
  const isPositive = netWorth >= 0;

  const assetChartData = assets.map(e => ({ name: e.label, value: Number(e.amount) }));
  const liabChartData = liabilities.map(e => ({ name: e.label, value: Number(e.amount) }));

  const c = {
    bg: theme === "dark" ? "bg-[#09090B]" : "bg-gray-50",
    card: theme === "dark" ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200 shadow-sm",
    text: theme === "dark" ? "text-[#FAFAFA]" : "text-gray-900",
    sub: theme === "dark" ? "text-[#71717A]" : "text-gray-400",
    muted: theme === "dark" ? "text-[#A1A1AA]" : "text-gray-500",
    input: theme === "dark" ? "bg-[#09090B] border-[#27272A] text-white placeholder-[#3F3F46]" : "bg-gray-50 border-gray-200 text-gray-900",
  };

  const assetLabels = ["Bank Account","Real Estate","Investments","Vehicle","Business","Other"];
  const liabLabels  = ["Mortgage","Credit Card","Car Loan","Student Loan","Personal Loan","Other"];

  return (
    <div className={`flex-1 overflow-y-auto px-6 py-6 ${c.bg}`}>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`text-2xl font-bold ${c.text}`}>Net Worth</h1>
            <p className={`text-sm mt-1 ${c.sub}`}>Your total financial picture — assets minus liabilities.</p>
          </div>
          <button onClick={() => setShowForm(p => !p)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-all cursor-pointer border-none">
            <Plus className="w-4 h-4" /> Add Entry
          </button>
        </div>

        {/* Net Worth Banner */}
        <div className={`${c.card} border rounded-2xl p-6 text-center`}>
          <p className={`text-sm ${c.muted} mb-1`}>Total Net Worth</p>
          <p className={`text-4xl font-bold ${isPositive ? "text-emerald-400" : "text-red-400"}`}>
            {isPositive ? "+" : ""}${Math.abs(netWorth).toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </p>
          <div className="flex justify-center gap-8 mt-4">
            <div className="text-center">
              <p className={`text-xs ${c.muted}`}>Total Assets</p>
              <p className="text-lg font-semibold text-blue-400">${totalAssets.toLocaleString()}</p>
            </div>
            <div className={`w-px ${theme === "dark" ? "bg-[#27272A]" : "bg-gray-200"}`} />
            <div className="text-center">
              <p className={`text-xs ${c.muted}`}>Total Liabilities</p>
              <p className="text-lg font-semibold text-red-400">${totalLiabilities.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* Add Form */}
        {showForm && (
          <div className={`${c.card} border rounded-2xl p-5`}>
            <h2 className={`text-sm font-semibold mb-4 ${c.text}`}>Add Entry</h2>
            <form onSubmit={addEntry} className="grid grid-cols-2 gap-3">
              <div className="col-span-2 flex gap-2">
                {(["asset","liability"] as const).map(t => (
                  <button key={t} type="button" onClick={() => setForm(p => ({ ...p, type: t, label: t === "asset" ? "Bank Account" : "Mortgage" }))}
                    className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all cursor-pointer border ${form.type === t
                      ? t === "asset" ? "bg-blue-600 border-blue-600 text-white" : "bg-red-600 border-red-600 text-white"
                      : theme === "dark" ? "border-[#27272A] text-[#A1A1AA] bg-transparent" : "border-gray-200 text-gray-500 bg-transparent"}`}>
                    {t === "asset" ? "Asset" : "Liability"}
                  </button>
                ))}
              </div>
              <select value={form.label} onChange={e => setForm(p => ({ ...p, label: e.target.value }))}
                className={`px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`}>
                {(form.type === "asset" ? assetLabels : liabLabels).map(l => <option key={l}>{l}</option>)}
              </select>
              <input required type="number" value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                placeholder="Amount ($)" className={`px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`} />
              <div className="col-span-2 flex gap-2">
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-all cursor-pointer border-none">Add</button>
                <button type="button" onClick={() => setShowForm(false)} className={`px-4 py-2 text-sm rounded-lg transition-all cursor-pointer border ${theme === "dark" ? "border-[#27272A] text-[#A1A1AA] bg-transparent" : "border-gray-200 text-gray-500 bg-transparent"}`}>Cancel</button>
              </div>
            </form>
          </div>
        )}

        {/* Charts + Lists */}
        <div className="grid grid-cols-2 gap-4">
          <EntrySection title="Assets" entries={assets} colors={ASSET_COLORS} chartData={assetChartData}
            onDelete={deleteEntry} c={c} theme={theme} accent="blue" iconMap={assetIcons} />
          <EntrySection title="Liabilities" entries={liabilities} colors={LIAB_COLORS} chartData={liabChartData}
            onDelete={deleteEntry} c={c} theme={theme} accent="red" iconMap={{}} />
        </div>

        {entries.length === 0 && (
          <div className={`${c.card} border rounded-2xl p-10 text-center`}>
            <TrendingUp className={`w-10 h-10 mx-auto mb-3 ${c.sub}`} />
            <p className={`text-sm ${c.sub}`}>Add your first asset or liability to get started!</p>
          </div>
        )}
      </div>
    </div>
  );
}

function EntrySection({ title, entries, colors, chartData, onDelete, c, theme, accent, iconMap }: any) {
  const total = entries.reduce((s: number, e: NWEntry) => s + Number(e.amount), 0);
  const accentColor = accent === "blue" ? "text-blue-400" : "text-red-400";
  return (
    <div className={`${c.card} border rounded-2xl p-4`}>
      <div className="flex items-center justify-between mb-3">
        <h3 className={`text-sm font-semibold ${c.text}`}>{title}</h3>
        <span className={`text-sm font-bold ${accentColor}`}>${total.toLocaleString()}</span>
      </div>
      {chartData.length > 0 && (
        <ResponsiveContainer width="100%" height={120}>
          <PieChart>
            <Pie data={chartData} dataKey="value" innerRadius={35} outerRadius={55} paddingAngle={2}>
              {chartData.map((_: any, i: number) => <Cell key={i} fill={colors[i % colors.length]} />)}
            </Pie>
            <Tooltip formatter={(v: any) => `$${Number(v).toLocaleString()}`}
              contentStyle={{ backgroundColor: theme === "dark" ? "#18181B" : "#fff", border: "1px solid #27272A", borderRadius: 8, fontSize: 11 }} />
          </PieChart>
        </ResponsiveContainer>
      )}
      <div className="space-y-2 mt-2">
        {entries.map((entry: NWEntry, i: number) => {
          const Icon = iconMap[entry.label] || Landmark;
          return (
            <div key={entry.id} className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: colors[i % colors.length] }} />
              <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${c.sub}`} />
              <span className={`text-xs flex-1 truncate ${c.text}`}>{entry.label}</span>
              <span className={`text-xs font-medium ${c.text}`}>${Number(entry.amount).toLocaleString()}</span>
              <button onClick={() => onDelete(entry.id)} className="cursor-pointer bg-transparent border-none p-0.5 opacity-30 hover:opacity-100 transition-opacity">
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
              </button>
            </div>
          );
        })}
        {entries.length === 0 && <p className={`text-xs text-center py-3 ${c.sub}`}>No {title.toLowerCase()} yet</p>}
      </div>
    </div>
  );
}
