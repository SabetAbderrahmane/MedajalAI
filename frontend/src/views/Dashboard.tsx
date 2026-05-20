import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { ViewTransition } from "../components/ViewTransition";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { ArrowUpRight, ArrowDownRight, Loader2, X, Plus, Pencil, Trash2 } from "lucide-react";
import React from "react";
import { authFetch } from "../lib/api";

type TransactionFormState = {
  type: "income" | "expense";
  amount: string;
  category: string;
  date: string;
  merchant: string;
  description: string;
};
type DashboardRangeKey = "7d" | "30d" | "90d" | "all";

const transactionDateValue = (transaction: any) => String(transaction.transaction_date || transaction.date || new Date().toISOString()).slice(0, 10);
const isIncomeTransaction = (transaction: any) => transaction.type === "income" || transaction.category === "Income";
const toTransactionForm = (transaction: any): TransactionFormState => ({
  type: isIncomeTransaction(transaction) ? "income" : "expense",
  amount: String(transaction.amount || ""),
  category: transaction.category || (isIncomeTransaction(transaction) ? "Income" : "Uncategorized"),
  date: transactionDateValue(transaction),
  merchant: transaction.merchant || transaction.title || "",
  description: transaction.description || transaction.note || "",
});

export default function Dashboard({ theme = "dark" }: { theme?: "dark" | "light" }) {
  const [data, setData] = useState<{ transactions: any[]; stats: any } | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<TransactionFormState | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [transactionError, setTransactionError] = useState("");
  const [transactionSuccess, setTransactionSuccess] = useState("");
  const [selectedChartRange, setSelectedChartRange] = useState<DashboardRangeKey>("7d");
  const navigate = useNavigate();
  const preferCurrency = localStorage.getItem("currency") || "USD";

  const isDark = theme === "dark";
  const c = {
    bg:      isDark ? "bg-[#09090B]"              : "bg-gray-50",
    header:  isDark ? "border-[#27272A]"          : "border-gray-200",
    sep:     isDark ? "text-[#3F3F46]"            : "text-gray-300",
    breadcrumb: isDark ? "text-[#A1A1AA]"         : "text-gray-400",
    activeText: isDark ? "text-white"             : "text-gray-900",
    badge:   isDark ? "bg-[#18181B] border-[#27272A] text-white" : "bg-white border-gray-200 text-gray-700 shadow-sm",
    card:    isDark ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200 shadow-sm",
    cardText:isDark ? "text-[#A1A1AA]"            : "text-gray-500",
    title:   isDark ? "text-white"                : "text-gray-900",
    grid:    isDark ? "#27272A"                   : "#f3f4f6",
    axis:    isDark ? "#71717A"                   : "#9ca3af",
    tooltip: isDark ? { backgroundColor: "#18181B", border: "1px solid #3F3F46", borderRadius: "8px", fontSize: "12px" }
                    : { backgroundColor: "#fff", border: "1px solid #e5e7eb", borderRadius: "8px", fontSize: "12px" },
    modal:   isDark ? "bg-[#18181B] border-[#27272A]"  : "bg-white border-gray-200 shadow-2xl",
    modalLabel: isDark ? "text-[#A1A1AA]"         : "text-gray-500",
    modalInput: isDark ? "bg-[#09090B] border-[#27272A] text-white placeholder-[#3F3F46]" : "bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-300",
    modalHead: isDark ? "border-[#27272A]"         : "border-gray-100",
    pill:    isDark ? "bg-[#27272A] text-white"   : "bg-gray-100 text-gray-700",
  };

  const loadDashboard = () => {
    authFetch("/api/data").then(r => r.json()).then(setData);
  };

  const notifyTransactionChanged = () => {
    window.dispatchEvent(new Event("medajal:transactions-changed"));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const amount = parseFloat((form.elements.namedItem("amount") as HTMLInputElement).value);
    if (!amount || amount <= 0) {
      setTransactionError("Amount must be greater than 0.");
      return;
    }
    const merchant = (form.elements.namedItem("merchant") as HTMLInputElement).value;
    const dateInput = (form.elements.namedItem("date") as HTMLInputElement)?.value;
    const date = dateInput ? new Date(dateInput).toISOString() : new Date().toISOString();
    const category = (form.elements.namedItem("category") as HTMLSelectElement)?.value || undefined;
    const note = (form.elements.namedItem("note") as HTMLInputElement)?.value || undefined;
    setTransactionError("");
    setTransactionSuccess("");
    setIsAdding(true);
    try {
      const response = await authFetch("/api/transactions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, merchant, date, category, note }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.detail || payload.error || "Failed to save transaction.");
      }
      form.reset();
      setIsModalOpen(false);
      setTransactionSuccess("Transaction saved.");
      loadDashboard();
      notifyTransactionChanged();
    } catch (err: any) {
      setTransactionError(err.message || "Failed to save transaction.");
    } finally {
      setIsAdding(false);
    }
  };

  const openEditTransaction = (transaction: any) => {
    setEditingTransaction(transaction);
    setEditForm(toTransactionForm(transaction));
    setTransactionError("");
    setTransactionSuccess("");
  };

  const handleEditTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransaction || !editForm) return;
    const amount = parseFloat(editForm.amount);
    if (!amount || amount <= 0) {
      setTransactionError("Amount must be greater than 0.");
      return;
    }
    setActionLoadingId(editingTransaction.id);
    setTransactionError("");
    setTransactionSuccess("");
    try {
      const response = await authFetch(`/api/transactions/${editingTransaction.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: editForm.type,
          amount,
          category: editForm.category || (editForm.type === "income" ? "Income" : "Uncategorized"),
          date: editForm.date,
          merchant: editForm.merchant,
          description: editForm.description,
        }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.detail || payload.error || "Failed to update transaction.");
      }
      setEditingTransaction(null);
      setEditForm(null);
      setTransactionSuccess("Transaction updated.");
      loadDashboard();
      notifyTransactionChanged();
    } catch (err: any) {
      setTransactionError(err.message || "Failed to update transaction.");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteTransaction = async (transaction: any) => {
    if (!window.confirm(`Delete ${transaction.merchant || transaction.category || "this transaction"}?`)) return;
    setActionLoadingId(transaction.id);
    setTransactionError("");
    setTransactionSuccess("");
    try {
      const response = await authFetch(`/api/transactions/${transaction.id}`, { method: "DELETE" });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.detail || payload.error || "Failed to delete transaction.");
      }
      setTransactionSuccess("Transaction deleted.");
      loadDashboard();
      notifyTransactionChanged();
    } catch (err: any) {
      setTransactionError(err.message || "Failed to delete transaction.");
    } finally {
      setActionLoadingId(null);
    }
  };

  const transactions = data?.transactions || [];
  const rangeDays: Record<Exclude<DashboardRangeKey, "all">, number> = { "7d": 7, "30d": 30, "90d": 90 };
  const chartTransactions = transactions.filter((t: any) => {
    if (selectedChartRange === "all") return true;
    const txDate = new Date(t.transaction_date || t.date);
    if (Number.isNaN(txDate.getTime())) return false;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - rangeDays[selectedChartRange] + 1);
    return txDate >= start;
  });
  const totalBalance = transactions.reduce((acc: number, t: any) =>
    acc + (isIncomeTransaction(t) ? Number(t.amount) : -Number(t.amount)), 0);
  const monthlyIncome = transactions.filter((t: any) => isIncomeTransaction(t))
    .reduce((acc: number, t: any) => acc + Number(t.amount), 0);
  const monthlyExpenses = transactions.filter((t: any) => !isIncomeTransaction(t))
    .reduce((acc: number, t: any) => acc + Number(t.amount), 0);

  const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const expensesByDay: Record<string, number> = { Mon:0,Tue:0,Wed:0,Thu:0,Fri:0,Sat:0,Sun:0 };
  chartTransactions.forEach((t: any) => {
    if (!isIncomeTransaction(t)) {
      const d = new Date(t.date);
      if (!isNaN(d.getTime())) expensesByDay[days[d.getDay()]] += Number(t.amount);
    }
  });
  const chartData = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(name => ({ name, value: expensesByDay[name] }));

  const categoryTotals = transactions.reduce((acc: any, t: any) => {
    if (!isIncomeTransaction(t) && t.category !== "Uncategorized")
      acc[t.category] = (acc[t.category] || 0) + Number(t.amount);
    return acc;
  }, {});
  const topCategory = Object.entries(categoryTotals).sort((a: any, b: any) => b[1] - a[1])[0] as [string, number] | undefined;
  const insightText = topCategory
    ? `Your highest expense category is ${topCategory[0]} with $${(topCategory[1] as number).toFixed(2)}.`
    : "Add transactions to unlock personalized AI insights.";

  return (
    <ViewTransition className="flex-1 flex flex-col overflow-hidden h-full">
      <div className={`flex-1 px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-y-auto ${c.bg}`}>
        <section className="lg:col-span-12 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
              <StatCard title="Total Balance" value={totalBalance} trend="+2.4% vs last month" type="positive" c={c} />
              <StatCard title="Monthly Spend" value={monthlyExpenses} trend="-2.1% vs last month" type="negative" c={c} />
              <StatCard title="Total Income" value={monthlyIncome} trend="+4.2% vs last month" type="positive" c={c} />
            </div>
            <button onClick={() => setIsModalOpen(true)}
              className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors cursor-pointer outline-none border-none text-sm font-medium whitespace-nowrap">
              + New Entry
            </button>
          </div>
          {transactionError && <p className="text-sm text-red-400">{transactionError}</p>}
          {transactionSuccess && <p className="text-sm text-emerald-400">{transactionSuccess}</p>}

          {/* AI Insight */}
          <div className={`${c.card} border rounded-xl p-4 flex items-start gap-3`}>
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 flex items-center justify-center flex-shrink-0">
              <span className="text-blue-400 text-sm">✦</span>
            </div>
            <div>
              <p className={`text-xs font-semibold text-blue-400 mb-0.5`}>AI Insight</p>
              <p className={`text-sm ${c.cardText}`}>{insightText}</p>
            </div>
          </div>

          {/* Chart */}
          <div className={`${c.card} border rounded-xl p-6 flex flex-col h-[340px]`}>
            <div className="flex justify-between items-center mb-6">
              <h3 className={`font-semibold text-sm ${c.title}`}>Spending Activity</h3>
              <div className="flex gap-2 text-[10px]">
                {(["7d", "30d", "90d", "all"] as DashboardRangeKey[]).map(range => (
                  <button
                    key={range}
                    onClick={() => setSelectedChartRange(range)}
                    className={`px-2 py-1 rounded cursor-pointer border-none transition-colors ${selectedChartRange === range ? c.pill : `${c.cardText} bg-transparent`}`}
                  >
                    {range === "all" ? "ALL" : range.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-full w-full -ml-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 0, left: 0, right: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
                  <XAxis dataKey="name" stroke={c.axis} fontSize={10} tickLine={false} axisLine={false} dy={10} />
                  <YAxis stroke={c.axis} fontSize={10} tickLine={false} axisLine={false} tickFormatter={v => `$${v}`} />
                  <Tooltip contentStyle={c.tooltip} itemStyle={{ color: isDark ? "#FAFAFA" : "#111" }} />
                  <Area type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorVal)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Transactions */}
          {transactions.length > 0 && (
            <div className={`${c.card} border rounded-xl overflow-hidden`}>
              <div className={`px-5 py-4 border-b ${c.header} flex items-center justify-between`}>
                <h3 className={`text-sm font-semibold ${c.title}`}>Recent Transactions</h3>
                <span className={`text-xs ${c.breadcrumb}`}>Last {Math.min(5, transactions.length)}</span>
              </div>
              {transactions.slice(0, 5).map((t: any, i: number) => {
                const isIncome = isIncomeTransaction(t);
                return (
                <div key={t.id || i} className={`flex items-center gap-3 px-5 py-3 border-b last:border-0 ${c.header}`}>
                  <div className="w-8 h-8 rounded-lg bg-blue-600/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-xs text-blue-400">{(t.merchant || t.category || "?")[0]}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium truncate ${c.title}`}>{t.merchant}</p>
                    <p className={`text-xs ${c.cardText}`}>{t.category} · {new Date(t.date).toLocaleDateString()}</p>
                  </div>
                  <p className={`text-sm font-semibold ${isIncome ? "text-emerald-500" : "text-red-400"}`}>
                    {isIncome ? "+" : "-"}${Math.abs(Number(t.amount)).toFixed(2)}
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditTransaction(t)}
                      disabled={actionLoadingId === t.id}
                      className={`p-1.5 rounded-md cursor-pointer border-none transition-colors ${isDark ? "bg-[#27272A] text-[#A1A1AA] hover:text-white" : "bg-gray-100 text-gray-500 hover:text-gray-900"}`}
                      title="Edit transaction"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteTransaction(t)}
                      disabled={actionLoadingId === t.id}
                      className="p-1.5 rounded-md cursor-pointer border-none bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors disabled:opacity-50"
                      title="Delete transaction"
                    >
                      {actionLoadingId === t.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className={`${c.modal} border rounded-2xl w-full max-w-md relative overflow-hidden`}>
            <div className={`flex items-center justify-between p-5 border-b ${c.modalHead}`}>
              <h3 className={`text-lg font-semibold ${c.title}`}>Add Entry</h3>
              <button onClick={() => setIsModalOpen(false)}
                className={`${c.cardText} hover:${c.title} transition-colors bg-transparent border-none cursor-pointer`}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5">
              <form onSubmit={handleAddTransaction} className="space-y-4 text-sm">
                <div>
                  <label className={`font-medium ${c.modalLabel} mb-1.5 block`}>Merchant / Title</label>
                  <input type="text" name="merchant" required
                    className={`w-full px-3 py-2.5 border rounded-lg focus:border-blue-500 focus:outline-none transition-all ${c.modalInput}`}
                    placeholder="e.g. Whole Foods" />
                </div>
                <div>
                  <label className={`font-medium ${c.modalLabel} mb-1.5 block text-[13px]`}>Amount</label>
                  <div className={`flex items-center w-full px-3 py-2.5 border rounded-lg transition-all focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 overflow-hidden ${c.modalInput}`}>
                    <span className={`${c.cardText} mr-2 select-none font-medium whitespace-nowrap`}>
                      {new Intl.NumberFormat(navigator.language || "en-US", { style: "currency", currency: preferCurrency }).formatToParts(0).find(x => x.type === 'currency')?.value || "$"}
                    </span>
                    <input type="number" name="amount" step="0.01" required
                      className="w-full bg-transparent outline-none border-none p-0 placeholder:text-gray-400"
                      placeholder="0.00" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`font-medium ${c.modalLabel} mb-1.5 block`}>Date</label>
                    <input type="date" name="date" defaultValue={new Date().toISOString().split("T")[0]}
                      className={`w-full px-3 py-2.5 border rounded-lg focus:border-blue-500 focus:outline-none transition-all ${c.modalInput} ${isDark ? "[color-scheme:dark]" : ""}`} />
                  </div>
                  <div>
                    <label className={`font-medium ${c.modalLabel} mb-1.5 block`}>Category</label>
                    <select name="category"
                      className={`w-full px-3 py-2.5 border rounded-lg focus:border-blue-500 focus:outline-none transition-all appearance-none ${c.modalInput}`}>
                      <option value="">Auto-categorize</option>
                      {["Housing","Food","Transport","Entertainment","Utilities","Shopping","Income","Healthcare"].map(o =>
                        <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className={`font-medium ${c.modalLabel} mb-1.5 block`}>Note (Optional)</label>
                  <input type="text" name="note"
                    className={`w-full px-3 py-2.5 border rounded-lg focus:border-blue-500 focus:outline-none transition-all ${c.modalInput}`}
                    placeholder="Brief description..." />
                </div>
                <button type="submit" disabled={isAdding}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer border-none">
                  {isAdding ? <Loader2 className="w-5 h-5 animate-spin" /> : "Save Entry"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {editingTransaction && editForm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className={`${c.modal} border rounded-2xl w-full max-w-md relative overflow-hidden`}>
            <div className={`flex items-center justify-between p-5 border-b ${c.modalHead}`}>
              <h3 className={`text-lg font-semibold ${c.title}`}>Edit Transaction</h3>
              <button onClick={() => { setEditingTransaction(null); setEditForm(null); }}
                className={`${c.cardText} hover:${c.title} transition-colors bg-transparent border-none cursor-pointer`}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5">
              <form onSubmit={handleEditTransaction} className="space-y-4 text-sm">
                {transactionError && <p className="text-sm text-red-400">{transactionError}</p>}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`font-medium ${c.modalLabel} mb-1.5 block`}>Type</label>
                    <select
                      value={editForm.type}
                      onChange={e => setEditForm({ ...editForm, type: e.target.value as "income" | "expense", category: e.target.value === "income" ? "Income" : editForm.category })}
                      className={`w-full px-3 py-2.5 border rounded-lg focus:border-blue-500 focus:outline-none transition-all appearance-none ${c.modalInput}`}
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </div>
                  <div>
                    <label className={`font-medium ${c.modalLabel} mb-1.5 block`}>Amount</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={editForm.amount}
                      onChange={e => setEditForm({ ...editForm, amount: e.target.value })}
                      className={`w-full px-3 py-2.5 border rounded-lg focus:border-blue-500 focus:outline-none transition-all ${c.modalInput}`}
                    />
                  </div>
                </div>
                <div>
                  <label className={`font-medium ${c.modalLabel} mb-1.5 block`}>Merchant / Description</label>
                  <input
                    type="text"
                    required
                    value={editForm.merchant}
                    onChange={e => setEditForm({ ...editForm, merchant: e.target.value })}
                    className={`w-full px-3 py-2.5 border rounded-lg focus:border-blue-500 focus:outline-none transition-all ${c.modalInput}`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`font-medium ${c.modalLabel} mb-1.5 block`}>Date</label>
                    <input
                      type="date"
                      value={editForm.date}
                      onChange={e => setEditForm({ ...editForm, date: e.target.value })}
                      className={`w-full px-3 py-2.5 border rounded-lg focus:border-blue-500 focus:outline-none transition-all ${c.modalInput} ${isDark ? "[color-scheme:dark]" : ""}`}
                    />
                  </div>
                  <div>
                    <label className={`font-medium ${c.modalLabel} mb-1.5 block`}>Category</label>
                    <select
                      value={editForm.category}
                      onChange={e => setEditForm({ ...editForm, category: e.target.value })}
                      className={`w-full px-3 py-2.5 border rounded-lg focus:border-blue-500 focus:outline-none transition-all appearance-none ${c.modalInput}`}
                    >
                      {["Housing","Food","Transport","Entertainment","Utilities","Shopping","Income","Healthcare","Uncategorized"].map(o =>
                        <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className={`font-medium ${c.modalLabel} mb-1.5 block`}>Note</label>
                  <input
                    type="text"
                    value={editForm.description}
                    onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                    className={`w-full px-3 py-2.5 border rounded-lg focus:border-blue-500 focus:outline-none transition-all ${c.modalInput}`}
                  />
                </div>
                <button type="submit" disabled={actionLoadingId === editingTransaction.id}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer border-none">
                  {actionLoadingId === editingTransaction.id ? <Loader2 className="w-5 h-5 animate-spin" /> : "Save Changes"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </ViewTransition>
  );
}

function StatCard({ title, value, trend, type, c }: any) {
  const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Math.abs(value));
  return (
    <div className={`${c.card} p-5 rounded-xl border`}>
      <p className={`text-xs ${c.cardText} mb-1 uppercase tracking-wider`}>{title}</p>
      <h3 className={`text-2xl font-bold ${c.title}`}>{fmt}</h3>
      <p className={`text-[10px] mt-1 ${type === "positive" ? "text-emerald-400" : "text-blue-400"}`}>{trend}</p>
    </div>
  );
}
