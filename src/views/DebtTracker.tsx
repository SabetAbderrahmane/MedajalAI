import React, { useState, useEffect } from "react";
import { CreditCard, Plus, Trash2, TrendingDown, DollarSign, Percent } from "lucide-react";
import { authFetch } from "../lib/api";

interface Debt {
  id: string;
  title: string;
  total: number;
  remaining: number;
  interest_rate: number;
  min_payment: number;
}

interface DebtTrackerProps { theme: "dark" | "light" }

export default function DebtTracker({ theme }: DebtTrackerProps) {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [form, setForm] = useState({ title: "", total: "", remaining: "", interest_rate: "", min_payment: "" });

  useEffect(() => { authFetch("/api/debts").then(r => r.json()).then(setDebts); }, []);

  async function addDebt(e: React.FormEvent) {
    e.preventDefault();
    const res = await authFetch("/api/debts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        total: parseFloat(form.total),
        remaining: parseFloat(form.remaining || form.total),
        interest_rate: parseFloat(form.interest_rate || "0"),
        min_payment: parseFloat(form.min_payment || "0"),
      }),
    });
    const debt = await res.json();
    setDebts(p => [...p, debt]);
    setForm({ title: "", total: "", remaining: "", interest_rate: "", min_payment: "" });
    setShowForm(false);
  }

  async function makePayment(debt: Debt) {
    const amount = parseFloat(payAmount);
    if (!amount || amount <= 0) return;
    const newRemaining = Math.max(0, Number(debt.remaining) - amount);
    await authFetch(`/api/debts/${debt.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ remaining: newRemaining }),
    });
    setDebts(p => p.map(d => d.id === debt.id ? { ...d, remaining: newRemaining } : d));
    setPayingId(null);
    setPayAmount("");
  }

  async function deleteDebt(id: string) {
    await authFetch(`/api/debts/${id}`, { method: "DELETE" });
    setDebts(p => p.filter(d => d.id !== id));
  }

  const totalDebt = debts.reduce((s, d) => s + Number(d.remaining), 0);
  const totalOriginal = debts.reduce((s, d) => s + Number(d.total), 0);
  const paidOff = totalOriginal - totalDebt;
  const overallPct = totalOriginal > 0 ? (paidOff / totalOriginal) * 100 : 0;

  const c = {
    bg: theme === "dark" ? "bg-[#09090B]" : "bg-gray-50",
    card: theme === "dark" ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200 shadow-sm",
    text: theme === "dark" ? "text-[#FAFAFA]" : "text-gray-900",
    sub: theme === "dark" ? "text-[#71717A]" : "text-gray-400",
    muted: theme === "dark" ? "text-[#A1A1AA]" : "text-gray-500",
    input: theme === "dark" ? "bg-[#09090B] border-[#27272A] text-white placeholder-[#3F3F46]" : "bg-gray-50 border-gray-200 text-gray-900",
    row: theme === "dark" ? "bg-[#27272A]/30 border-[#27272A]" : "bg-gray-50 border-gray-100",
    track: theme === "dark" ? "bg-[#27272A]" : "bg-gray-200",
  };

  return (
    <div className={`flex-1 overflow-y-auto px-6 py-6 ${c.bg}`}>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`text-2xl font-bold ${c.text}`}>Debt Tracker</h1>
            <p className={`text-sm mt-1 ${c.sub}`}>Monitor and eliminate your debts strategically.</p>
          </div>
          <button onClick={() => setShowForm(p => !p)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-all cursor-pointer border-none">
            <Plus className="w-4 h-4" /> Add Debt
          </button>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Total Remaining", value: `$${totalDebt.toFixed(2)}`, icon: CreditCard, color: "text-red-400" },
            { label: "Paid Off", value: `$${paidOff.toFixed(2)}`, icon: TrendingDown, color: "text-emerald-400" },
            { label: "Overall Progress", value: `${overallPct.toFixed(0)}%`, icon: Percent, color: "text-blue-400" },
          ].map(s => (
            <div key={s.label} className={`${c.card} border rounded-2xl p-4`}>
              <div className="flex items-center justify-between mb-2">
                <p className={`text-xs ${c.muted}`}>{s.label}</p>
                <s.icon className={`w-4 h-4 ${s.color}`} />
              </div>
              <p className={`text-xl font-bold ${c.text}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* Overall progress bar */}
        {totalOriginal > 0 && (
          <div className={`${c.card} border rounded-2xl p-5`}>
            <div className="flex justify-between mb-2">
              <span className={`text-sm font-medium ${c.text}`}>Total Debt Freedom</span>
              <span className={`text-sm font-bold text-emerald-400`}>{overallPct.toFixed(1)}%</span>
            </div>
            <div className={`h-2.5 rounded-full ${c.track}`}>
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-700"
                style={{ width: `${Math.min(overallPct, 100)}%` }} />
            </div>
            <div className={`flex justify-between mt-1.5 text-xs ${c.sub}`}>
              <span>$0</span><span>${totalOriginal.toFixed(2)}</span>
            </div>
          </div>
        )}

        {/* Add Form */}
        {showForm && (
          <div className={`${c.card} border rounded-2xl p-5`}>
            <h2 className={`text-sm font-semibold mb-4 ${c.text}`}>Add New Debt</h2>
            <form onSubmit={addDebt} className="grid grid-cols-2 gap-3">
              <input required value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                placeholder="Debt name (e.g. Credit Card)" className={`col-span-2 px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`} />
              <input required type="number" value={form.total} onChange={e => setForm(p => ({ ...p, total: e.target.value }))}
                placeholder="Original amount ($)" className={`px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`} />
              <input type="number" value={form.remaining} onChange={e => setForm(p => ({ ...p, remaining: e.target.value }))}
                placeholder="Remaining ($) — blank = same" className={`px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`} />
              <input type="number" step="0.01" value={form.interest_rate} onChange={e => setForm(p => ({ ...p, interest_rate: e.target.value }))}
                placeholder="Interest rate (%)" className={`px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`} />
              <input type="number" value={form.min_payment} onChange={e => setForm(p => ({ ...p, min_payment: e.target.value }))}
                placeholder="Min. payment ($)" className={`px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`} />
              <div className="col-span-2 flex gap-2">
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-all cursor-pointer border-none">Add</button>
                <button type="button" onClick={() => setShowForm(false)} className={`px-4 py-2 text-sm rounded-lg transition-all cursor-pointer border ${theme === "dark" ? "border-[#27272A] text-[#A1A1AA] hover:text-white bg-transparent" : "border-gray-200 text-gray-600 bg-transparent"}`}>Cancel</button>
              </div>
            </form>
          </div>
        )}

        {/* Debt List */}
        <div className="space-y-3">
          {debts.length === 0 && !showForm && (
            <div className={`${c.card} border rounded-2xl p-10 text-center`}>
              <CreditCard className={`w-10 h-10 mx-auto mb-3 ${c.sub}`} />
              <p className={`text-sm ${c.sub}`}>No debts tracked yet. Add one to get started!</p>
            </div>
          )}
          {debts.map(debt => {
            const pct = Number(debt.total) > 0 ? ((Number(debt.total) - Number(debt.remaining)) / Number(debt.total)) * 100 : 0;
            return (
              <div key={debt.id} className={`${c.card} border rounded-2xl p-5`}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className={`text-sm font-semibold ${c.text}`}>{debt.title}</p>
                    <div className={`flex gap-3 text-xs mt-0.5 ${c.sub}`}>
                      {Number(debt.interest_rate) > 0 && <span>{debt.interest_rate}% APR</span>}
                      {Number(debt.min_payment) > 0 && <span>Min: ${Number(debt.min_payment).toFixed(2)}/mo</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <p className={`text-sm font-bold ${c.text}`}>${Number(debt.remaining).toFixed(2)}</p>
                      <p className={`text-xs ${c.sub}`}>of ${Number(debt.total).toFixed(2)}</p>
                    </div>
                    <button onClick={() => deleteDebt(debt.id)} className="cursor-pointer bg-transparent border-none p-1 opacity-30 hover:opacity-100 transition-opacity">
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                </div>
                <div className={`h-2 rounded-full mb-3 ${c.track}`}>
                  <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-blue-400 transition-all duration-700"
                    style={{ width: `${Math.min(pct, 100)}%` }} />
                </div>
                <div className="flex items-center gap-2">
                  {payingId === debt.id ? (
                    <>
                      <input type="number" value={payAmount} onChange={e => setPayAmount(e.target.value)}
                        placeholder="Payment amount" className={`flex-1 px-3 py-1.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 ${c.input}`} />
                      <button onClick={() => makePayment(debt)} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg transition-all cursor-pointer border-none">Pay</button>
                      <button onClick={() => { setPayingId(null); setPayAmount(""); }} className={`px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer border ${theme === "dark" ? "border-[#27272A] text-[#A1A1AA] bg-transparent" : "border-gray-200 text-gray-500 bg-transparent"}`}>Cancel</button>
                    </>
                  ) : (
                    <button onClick={() => setPayingId(debt.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer border ${theme === "dark" ? "border-[#27272A] text-[#A1A1AA] hover:text-white bg-transparent" : "border-gray-200 text-gray-600 hover:text-gray-900 bg-transparent"}`}>
                      <DollarSign className="w-3.5 h-3.5" /> Make Payment
                    </button>
                  )}
                  <span className={`text-xs ml-auto ${c.sub}`}>{pct.toFixed(1)}% paid</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
