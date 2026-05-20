import React, { useState, useEffect } from "react";
import { ViewTransition } from "../components/ViewTransition";
import { Plus, Target, Wallet, Loader2, Trash2 } from "lucide-react";
import { authFetch } from "../lib/api";

export default function Budgets({ theme = "dark" }: { theme?: "dark" | "light" }) {
  const [budgets, setBudgets] = useState<Record<string, any>>({});
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);

  const isDark = theme === "dark";
  const c = {
    bg:      isDark ? "bg-[#09090B]"        : "bg-gray-50",
    header:  isDark ? "border-[#27272A]"    : "border-gray-200",
    card:    isDark ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200 shadow-sm",
    inner:   isDark ? "bg-[#27272A]/50 border-[#3F3F46]/50" : "bg-gray-50 border-gray-200",
    label:   isDark ? "text-[#A1A1AA]"      : "text-gray-500",
    input:   isDark ? "bg-[#09090B] border-[#27272A] text-white placeholder-[#3F3F46] focus:border-blue-500" : "bg-white border-gray-200 text-gray-900 placeholder-gray-300 focus:border-blue-500",
    select:  isDark ? "bg-[#09090B] border-[#27272A] text-white focus:border-blue-500" : "bg-white border-gray-200 text-gray-900 focus:border-blue-500",
    track:   isDark ? "bg-[#18181B]"        : "bg-gray-200",
    empty:   isDark ? "text-[#A1A1AA]"      : "text-gray-400",
    title:   isDark ? "text-white"          : "text-gray-900",
    sub:     isDark ? "text-[#A1A1AA]"      : "text-gray-500",
    breadcrumb: isDark ? "text-[#A1A1AA]"  : "text-gray-400",
    active:  isDark ? "text-white"          : "text-gray-900",
    sep:     isDark ? "text-[#3F3F46]"      : "text-gray-300",
  };

  const fetchBudgets = () => {
    authFetch("/api/data").then(r => r.json()).then(d => {
      setBudgets(d.budgets || {});
      setTransactions(d.transactions || []);
      setLoading(false);
    });
  };
  useEffect(() => {
    fetchBudgets();
    window.addEventListener("medajal:transactions-changed", fetchBudgets);
    return () => window.removeEventListener("medajal:transactions-changed", fetchBudgets);
  }, []);

  const preferCurrency = localStorage.getItem("currency") || "USD";
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat(navigator.language || "en-US", {
      style: "currency",
      currency: preferCurrency,
    }).format(val);
  };

  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const category = (form.elements.namedItem("category") as HTMLInputElement).value;
    const amount = parseFloat((form.elements.namedItem("amount") as HTMLInputElement).value);
    const period = (form.elements.namedItem("period") as HTMLSelectElement)?.value || "monthly";
    const alert = parseFloat((form.elements.namedItem("alert") as HTMLInputElement)?.value || "80");
    setIsAdding(true);
    await authFetch("/api/budgets", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, amount, period, alert }),
    });
    form.reset();
    setIsAdding(false);
    fetchBudgets();
  };

  const handleDeleteBudget = async (id: number) => {
    await authFetch(`/api/budgets/${id}`, { method: "DELETE" });
    fetchBudgets();
  };

  const handleAddExpense = async (category: string, amount: number) => {
    if (!amount || amount <= 0) return;
    await authFetch("/api/budgets/spend", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: Math.abs(amount), category }),
    });
    fetchBudgets();
  };

  return (
    <ViewTransition className="flex-1 flex flex-col overflow-hidden h-full">
      <div className={`flex-1 px-6 py-6 overflow-y-auto ${c.bg}`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-7xl mx-auto">
          <div className="lg:col-span-8 space-y-4">
            <div className={`${c.card} rounded-xl border p-5`}>
              <h4 className={`text-sm font-semibold mb-4 ${c.title}`}>Current Budgets</h4>
              {loading ? (
                <div className="flex items-center justify-center p-12">
                  <Loader2 className={`w-6 h-6 animate-spin ${c.empty}`} />
                </div>
              ) : Object.keys(budgets).length === 0 ? (
                <div className={`flex flex-col items-center justify-center p-12 ${c.empty}`}>
                  <Wallet className="w-12 h-12 mb-4 opacity-20" />
                  <p className="text-sm">No budgets set yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pb-2">
                  {Object.entries(budgets).map(([category, value]) => {
                    const amount = typeof value === "object" && value !== null ? (value as any).amount : value;
                    const period = typeof value === "object" && value !== null ? (value as any).period : "monthly";
                    const id = typeof value === "object" && value !== null ? (value as any).id : null;
                    const spent = typeof value === "object" && value !== null ? Number((value as any).spent || 0) : 0;
                    
                    const remaining = Math.max(amount - spent, 0);
                    const progress = amount > 0 ? Math.min((spent / amount) * 100, 100) : 0;
                    const alertPerc = typeof value === "object" && value !== null && (value as any).alert ? (value as any).alert : 80;
                    
                    return (
                      <div key={category} className={`${c.inner} p-4 rounded-xl border group relative`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className={`font-semibold text-sm ${c.title}`}>{category}</span>
                          <Target className={`w-4 h-4 text-blue-400 transition-opacity ${id ? "group-hover:opacity-0" : ""}`} />
                        </div>
                        <p className={`text-2xl font-bold ${c.title}`}>{formatCurrency(amount)}</p>
                        <div className={`text-xs ${c.sub} mt-1 mb-3 space-y-1`}>
                          <p className="flex justify-between">
                            <span>Spent: <span className={c.title}>{formatCurrency(spent)}</span></span>
                            <span className="capitalize text-[10px] bg-blue-500/10 text-blue-500 px-1.5 py-0.5 rounded">{period}</span>
                          </p>
                          <p className="flex justify-between">
                            <span>Remaining: <span className={remaining > 0 ? "text-green-500" : "text-red-500"}>{formatCurrency(remaining)}</span></span>
                            <span>{progress.toFixed(0)}%</span>
                          </p>
                        </div>
                        <div className={`w-full ${c.track} h-2 rounded-full overflow-hidden`}>
                          <div className="h-full rounded-full transition-all"
                            style={{ 
                              width: `${progress}%`, 
                              backgroundColor: progress >= alertPerc ? "#ef4444" : progress >= alertPerc - 15 ? "#f59e0b" : "#3b82f6" 
                            }} 
                          />
                        </div>
                        {progress >= alertPerc && (
                          <p className="text-[10px] text-red-500 font-medium mt-1.5 mb-2">
                            Approaching limit ({Number(alertPerc).toFixed(0)}% alert threshold)
                          </p>
                        )}
                        <form className="mt-4 flex w-full gap-2 border-t border-gray-200 dark:border-[#3F3F46] pt-3" onSubmit={(e) => {
                          e.preventDefault();
                          const val = parseFloat((e.currentTarget.elements.namedItem("addval") as HTMLInputElement).value);
                          handleAddExpense(category, val);
                          e.currentTarget.reset();
                        }}>
                          <div className={`flex items-center w-full px-2 py-1.5 border rounded-md transition-all focus-within:ring-2 focus-within:ring-red-500/20 focus-within:border-red-500 overflow-hidden ${isDark ? "bg-[#09090B] border-[#27272A] text-white" : "bg-white border-gray-200 text-gray-900"}`}>
                            <span className={`${c.sub} mr-1 text-[10px] select-none font-medium whitespace-nowrap`}>
                               {new Intl.NumberFormat(navigator.language || "en-US", { style: "currency", currency: preferCurrency }).formatToParts(0).find(x => x.type === 'currency')?.value || "$"}
                            </span>
                            <input name="addval" type="number" step="0.01" min="0.01" required placeholder="Spend" 
                              className="w-full text-xs bg-transparent outline-none border-none p-0 placeholder:text-gray-400" />
                          </div>
                          <button type="submit" 
                            className={`px-2.5 py-1.5 text-[11px] font-medium text-white bg-red-500 hover:bg-red-600 rounded-md transition-colors whitespace-nowrap cursor-pointer border-none`}>
                            Add
                          </button>
                        </form>
                        {id && (
                          <button onClick={() => handleDeleteBudget(id)}
                            className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity bg-red-500/10 p-1.5 rounded-md text-red-400 cursor-pointer border-none">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className={`${c.card} rounded-xl border p-5 sticky top-8`}>
              <h4 className={`text-sm font-semibold mb-4 flex items-center gap-2 ${c.title}`}>
                <Plus className="w-4 h-4 text-blue-500" /> Add Budget
              </h4>
              <form onSubmit={handleAddBudget} className="space-y-4 text-xs">
                <div>
                  <label className={`font-medium ${c.label} mb-1.5 block`}>Category</label>
                  <input type="text" name="category" required
                    className={`w-full px-3 py-2.5 border rounded-lg focus:outline-none transition-all ${c.input}`}
                    placeholder="e.g. Travel" />
                </div>
                <div>
                  <label className={`font-medium ${c.label} mb-1.5 block text-[13px]`}>Monthly Limit</label>
                  <div className={`flex items-center w-full px-3 py-2.5 border rounded-lg transition-all focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 overflow-hidden ${isDark ? "bg-[#09090B] border-[#27272A] text-white" : "bg-white border-gray-200 text-gray-900"}`}>
                    <span className={`${c.sub} mr-2 select-none font-medium whitespace-nowrap`}>
                      {new Intl.NumberFormat(navigator.language || "en-US", { style: "currency", currency: preferCurrency }).formatToParts(0).find(x => x.type === 'currency')?.value || "$"}
                    </span>
                    <input type="number" name="amount" step="0.01" required
                      className="w-full bg-transparent outline-none border-none p-0 placeholder:text-gray-400"
                      placeholder="0.00" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`font-medium ${c.label} mb-1.5 block`}>Period</label>
                    <select name="period" className={`w-full px-3 py-2.5 border rounded-lg focus:outline-none transition-all appearance-none ${c.select}`}>
                      <option value="monthly">Monthly</option>
                      <option value="weekly">Weekly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                  <div>
                    <label className={`font-medium ${c.label} mb-1.5 block`}>Alert at</label>
                    <div className="relative">
                      <input type="number" name="alert" defaultValue="80"
                        className={`w-full px-3 pr-7 py-2.5 border rounded-lg focus:outline-none transition-all ${c.input}`} />
                      <span className={`absolute right-3 top-1/2 -translate-y-1/2 ${c.sub}`}>%</span>
                    </div>
                  </div>
                </div>
                <button type="submit" disabled={isAdding}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer border-none mt-2">
                  {isAdding ? <Loader2 className="w-4 h-4 animate-spin" /> : "Set Budget"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </ViewTransition>
  );
}
