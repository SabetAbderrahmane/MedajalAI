import React, { useState, useEffect } from "react";
import { ViewTransition } from "../components/ViewTransition";
import { Plus, Trophy, Loader2, Trash2, Target } from "lucide-react";
import { authFetch } from "../lib/api";

export default function Goals({ theme = "dark" }: { theme?: "dark" | "light" }) {
  const [goals, setGoals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);

  const isDark = theme === "dark";

  const c = {
    bg:      isDark ? "bg-[#09090B]"        : "bg-gray-50",
    header:  isDark ? "border-[#27272A]"    : "border-gray-200",
    breadcrumb: isDark ? "text-[#A1A1AA]"  : "text-gray-400",
    active:  isDark ? "text-white"          : "text-gray-900",
    card:    isDark ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200 shadow-sm",
    inner:   isDark ? "bg-[#27272A]/30 border-[#3F3F46]" : "bg-gray-50 border-gray-200",
    label:   isDark ? "text-[#A1A1AA]"      : "text-gray-500",
    input:   isDark ? "bg-[#09090B] border-[#27272A] text-white placeholder-[#3F3F46] focus:border-emerald-500" : "bg-white border-gray-200 text-gray-900 placeholder-gray-300 focus:border-emerald-500",
    btn:     isDark ? "bg-emerald-600 hover:bg-emerald-700" : "bg-emerald-600 hover:bg-emerald-700",
    track:   isDark ? "bg-[#27272A]"        : "bg-gray-200",
    empty:   isDark ? "text-[#A1A1AA]"      : "text-gray-400",
    title:   isDark ? "text-white"          : "text-gray-900",
    sub:     isDark ? "text-[#A1A1AA]"      : "text-gray-500",
    divider: isDark ? "border-[#27272A]"    : "border-gray-100",
  };

  const preferCurrency = localStorage.getItem("currency") || "USD";
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat(navigator.language || "en-US", {
      style: "currency",
      currency: preferCurrency,
    }).format(val);
  };

  const fetchGoals = () => {
    authFetch("/api/data").then(r => r.json()).then(d => { setGoals(d.goals || []); setLoading(false); });
  };
  useEffect(() => { fetchGoals(); }, []);

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const title = (form.elements.namedItem("title") as HTMLInputElement).value;
    const current = parseFloat((form.elements.namedItem("current") as HTMLInputElement).value) || 0;
    const target = parseFloat((form.elements.namedItem("target") as HTMLInputElement).value);
    setIsAdding(true);
    await authFetch("/api/goals", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, current, target }),
    });
    form.reset();
    setIsAdding(false);
    fetchGoals();
  };

  const handleAddFunds = async (id: string, amount: number) => {
    if (!amount || amount <= 0) return;
    await authFetch(`/api/goals/${id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount }),
    });
    fetchGoals();
  };

  const handleDeleteGoal = async (id: string) => {
    await authFetch(`/api/goals/${id}`, { method: "DELETE" });
    fetchGoals();
  };

  return (
    <ViewTransition className="flex-1 flex flex-col overflow-hidden h-full">
      <div className={`flex-1 px-6 py-6 overflow-y-auto ${c.bg}`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-7xl mx-auto">
          <div className="lg:col-span-8 space-y-4">
            <div className={`${c.card} rounded-xl border p-5`}>
              <h4 className={`text-sm font-semibold mb-6 flex items-center gap-2 ${c.title}`}>
                <Trophy className="w-4 h-4 text-emerald-500" /> Active Goals
              </h4>
              {loading ? (
                <div className="flex items-center justify-center p-12">
                  <Loader2 className={`w-6 h-6 animate-spin ${c.empty}`} />
                </div>
              ) : goals.length === 0 ? (
                <div className={`flex flex-col items-center justify-center p-12 ${c.empty}`}>
                  <Trophy className="w-12 h-12 mb-4 opacity-20" />
                  <p className="text-sm">No savings goals yet.</p>
                </div>
              ) : (
                <div className="space-y-5 pb-2">
                  {goals.map(goal => {
                    const progress = Math.min(100, Math.round((goal.current / goal.target) * 100)) || 0;
                    const remaining = Math.max(0, goal.target - goal.current);
                    return (
                      <div key={goal.id} className={`${c.inner} p-4 rounded-xl border group relative flex flex-col md:flex-row md:items-center gap-4`}>
                        <div className="flex-1">
                          <div className="flex justify-between mb-3 text-sm">
                            <span className={`font-semibold py-1 ${c.title}`}>{goal.title}</span>
                            <span className={`font-medium py-1 text-xs ${c.sub}`}>
                              {formatCurrency(Number(goal.current))} / {formatCurrency(Number(goal.target))}
                            </span>
                          </div>
                          <div className={`w-full ${c.track} h-2.5 rounded-full overflow-hidden mb-2`}>
                            <div className="bg-emerald-500 h-full rounded-full transition-all duration-700"
                              style={{ width: `${progress}%` }} />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-emerald-500 font-semibold">{progress}% achieved</span>
                            {remaining > 0 && <span className={`text-[11px] ${c.sub}`}>{formatCurrency(remaining)} to go</span>}
                            {remaining <= 0 && <span className={`text-[11px] text-emerald-400`}>Goal Reached! 🎉</span>}
                          </div>
                        </div>
                        
                        <div className={`md:border-l ${c.divider} md:pl-5 flex flex-col justify-center gap-2.5 min-w-[220px]`}>
                          <form className="flex w-full gap-2" onSubmit={(e) => {
                            e.preventDefault();
                            const val = parseFloat((e.currentTarget.elements.namedItem("addval") as HTMLInputElement).value);
                            handleAddFunds(goal.id, val);
                            e.currentTarget.reset();
                          }}>
                            <div className="relative flex-1">
                              <span className={`absolute left-2.5 top-1/2 -translate-y-1/2 text-xs ${c.sub}`}>+</span>
                              <input name="addval" type="number" step="0.01" min="0.01" required placeholder="Amount" 
                                className={`w-full pl-6 pr-2 py-2 text-xs border rounded-lg focus:outline-none transition-all ${c.input}`} />
                            </div>
                            <button type="submit" 
                              className={`px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer border-none`}>
                              Deposit
                            </button>
                          </form>
                          
                          <button onClick={() => handleDeleteGoal(goal.id)}
                            className="w-full flex items-center justify-center bg-red-500/10 hover:bg-red-500/20 text-red-500 py-2 rounded-lg transition-colors text-xs font-medium border-none cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Delete Goal
                          </button>
                        </div>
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
                <Plus className="w-4 h-4 text-emerald-500" /> New Goal
              </h4>
              <form onSubmit={handleAddGoal} className="space-y-4 text-xs">
                <div>
                  <label className={`font-medium ${c.label} mb-1.5 block text-[13px]`}>Goal Title</label>
                  <input type="text" name="title" required
                    className={`w-full px-3 py-2.5 border rounded-lg transition-all focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none ${isDark ? "bg-[#09090B] border-[#27272A] text-white" : "bg-white border-gray-200 text-gray-900"}`}
                    placeholder="e.g. Europe Summer" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`font-medium ${c.label} mb-1.5 block text-[13px]`}>Current Saved</label>
                    <div className={`flex items-center w-full px-3 py-2.5 border rounded-lg transition-all focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-500 overflow-hidden ${isDark ? "bg-[#09090B] border-[#27272A] text-white" : "bg-white border-gray-200 text-gray-900"}`}>
                      <span className={`${c.sub} mr-2 select-none font-medium whitespace-nowrap`}>
                        {new Intl.NumberFormat(navigator.language || "en-US", { style: "currency", currency: preferCurrency }).formatToParts(0).find(x => x.type === 'currency')?.value || "$"}
                      </span>
                      <input type="number" name="current" step="0.01"
                        className="w-full bg-transparent outline-none border-none p-0 placeholder:text-gray-400"
                        placeholder="0.00" />
                    </div>
                  </div>
                  <div>
                    <label className={`font-medium ${c.label} mb-1.5 block text-[13px]`}>Target Amount</label>
                    <div className={`flex items-center w-full px-3 py-2.5 border rounded-lg transition-all focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-500 overflow-hidden ${isDark ? "bg-[#09090B] border-[#27272A] text-white" : "bg-white border-gray-200 text-gray-900"}`}>
                      <span className={`${c.sub} mr-2 select-none font-medium whitespace-nowrap`}>
                        {new Intl.NumberFormat(navigator.language || "en-US", { style: "currency", currency: preferCurrency }).formatToParts(0).find(x => x.type === 'currency')?.value || "$"}
                      </span>
                      <input type="number" name="target" step="0.01" required
                        className="w-full bg-transparent outline-none border-none p-0 placeholder:text-gray-400"
                        placeholder="0.00" />
                    </div>
                  </div>
                </div>
                <button type="submit" disabled={isAdding}
                  className={`w-full py-2.5 ${c.btn} text-white font-medium rounded-lg transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer border-none mt-2`}>
                  {isAdding ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Goal"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </ViewTransition>
  );
}
