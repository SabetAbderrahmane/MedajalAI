import React, { useState, useEffect } from "react";
import { ViewTransition } from "../components/ViewTransition";
import { Plus, Target, Wallet, Loader2 } from "lucide-react";

export default function Budgets() {
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);

  const fetchBudgets = () => {
    fetch("/api/data")
      .then((res) => res.json())
      .then((data) => {
        setBudgets(data.budgets || {});
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchBudgets();
  }, []);

  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const category = (form.elements.namedItem("category") as HTMLInputElement).value;
    const amount = parseFloat((form.elements.namedItem("amount") as HTMLInputElement).value);
    const period = (form.elements.namedItem("period") as HTMLSelectElement)?.value || "monthly";
    const alert = parseFloat((form.elements.namedItem("alert") as HTMLInputElement)?.value || "80");

    setIsAdding(true);
    await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, amount, period, alert }),
    });
    form.reset();
    setIsAdding(false);
    fetchBudgets();
  };

  return (
    <ViewTransition className="flex-1 flex flex-col overflow-hidden h-full">
      <header className="h-16 border-b border-[#27272A] px-8 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2 text-sm text-[#A1A1AA]">
          <span>Workspace</span>
          <span className="text-[#3F3F46]">/</span>
          <span className="text-white">Budgets</span>
        </div>
      </header>

      <div className="flex-1 p-8 overflow-y-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-7xl mx-auto">
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-[#18181B] rounded-xl border border-[#27272A] p-5">
              <h4 className="text-sm font-semibold mb-4">Current Budgets</h4>
              {loading ? (
                <div className="flex items-center justify-center p-12">
                  <Loader2 className="w-6 h-6 animate-spin text-[#A1A1AA]" />
                </div>
              ) : Object.keys(budgets).length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 text-[#A1A1AA]">
                  <Wallet className="w-12 h-12 mb-4 opacity-20" />
                  <p className="text-sm">No budgets set yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pb-2">
                  {Object.entries(budgets).map(([category, value]) => {
                    const amount = typeof value === 'object' && value !== null ? (value as any).amount : value;
                    const period = typeof value === 'object' && value !== null ? (value as any).period : 'monthly';
                    return (
                    <div key={category} className="bg-[#27272A]/50 p-4 rounded-lg border border-[#3F3F46]/50">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-white text-sm">{category}</span>
                        <Target className="w-4 h-4 text-blue-400" />
                      </div>
                      <p className="text-2xl font-bold text-white">${amount}</p>
                      <p className="text-[10px] text-[#A1A1AA] mt-1 capitalize">{period} Goal</p>
                    </div>
                  )})}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="bg-[#18181B] rounded-xl border border-[#27272A] p-5 sticky top-8 text-white">
              <h4 className="text-sm font-semibold mb-4 flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-500" />
                Add Budget
              </h4>
              <form onSubmit={handleAddBudget} className="space-y-4 text-xs">
                <div>
                  <label className="font-medium text-[#A1A1AA] mb-1.5 block">Category</label>
                  <input
                    type="text"
                    name="category"
                    required
                    className="w-full px-3 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all placeholder-[#3F3F46] text-white"
                    placeholder="e.g. Travel"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#A1A1AA] mb-1.5 block">Monthly Limit</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]">$</span>
                    <input
                      type="number"
                      name="amount"
                      step="0.01"
                      required
                      className="w-full pl-7 pr-3 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all placeholder-[#3F3F46] text-white"
                      placeholder="0.00"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-medium text-[#A1A1AA] mb-1.5 block">Reset Period</label>
                    <select 
                      name="period" 
                      className="w-full px-3 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all text-white appearance-none"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="weekly">Weekly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-medium text-[#A1A1AA] mb-1.5 block">Alert me at</label>
                    <div className="relative">
                      <input 
                        type="number" 
                        name="alert" 
                        defaultValue="80"
                        className="w-full px-3 pr-7 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all text-white" 
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A]">%</span>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isAdding}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer border-none mt-2"
                >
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
