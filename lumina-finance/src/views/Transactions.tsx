import React, { useState, useEffect } from "react";
import { ViewTransition } from "../components/ViewTransition";
import { Plus, Search, Tag, Calendar, DollarSign, Loader2 } from "lucide-react";
import { format } from "date-fns";

export default function Transactions() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchTransactions = () => {
    setLoading(true);
    fetch("/api/data")
      .then((res) => res.json())
      .then((data) => {
        setTransactions(data.transactions || []);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const amount = parseFloat((form.elements.namedItem("amount") as HTMLInputElement).value);
    const merchant = (form.elements.namedItem("merchant") as HTMLInputElement).value;
    const dateInput = (form.elements.namedItem("date") as HTMLInputElement)?.value;
    const date = dateInput ? new Date(dateInput).toISOString() : new Date().toISOString();
    const category = (form.elements.namedItem("category") as HTMLSelectElement)?.value || undefined;
    const note = (form.elements.namedItem("note") as HTMLInputElement)?.value || undefined;

    setIsAdding(true);
    await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, merchant, date, category, note })
    });
    form.reset();
    (form.elements.namedItem("date") as HTMLInputElement).value = new Date().toISOString().split('T')[0];
    setIsAdding(false);
    fetchTransactions();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    fetchTransactions();
  };

  return (
    <ViewTransition className="flex-1 flex flex-col overflow-hidden h-full">
      <header className="h-16 border-b border-[#27272A] px-8 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2 text-sm text-[#A1A1AA]">
          <span>Workspace</span>
          <span className="text-[#3F3F46]">/</span>
          <span className="text-white">Transactions</span>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
            <input 
              type="text" 
              placeholder="Search..." 
              className="pl-9 pr-4 py-1.5 bg-[#18181B] border border-[#27272A] rounded-lg text-sm focus:outline-none focus:border-blue-500 transition-colors w-64 text-white"
            />
          </div>
        </div>
      </header>

      <div className="flex-1 p-8 overflow-y-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-7xl mx-auto">
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-[#18181B] rounded-xl border border-[#27272A] p-5">
              <h4 className="text-sm font-semibold mb-4">Recent Activity</h4>
               {loading ? (
                   <div className="flex items-center justify-center p-12">
                       <Loader2 className="w-6 h-6 animate-spin text-[#A1A1AA]" />
                   </div>
               ) : transactions.length === 0 ? (
                   <div className="flex flex-col items-center justify-center p-12 text-[#A1A1AA]">
                       <DollarSign className="w-12 h-12 mb-4 opacity-20" />
                       <p className="text-sm">No transactions yet.</p>
                   </div>
               ) : (
                  <div className="space-y-3 pb-2">
                      {transactions.slice().reverse().map((t) => (
                      <div key={t.id} className="flex items-center justify-between text-xs group">
                          <div className="flex items-center gap-3">
                             <div className="w-8 h-8 rounded bg-[#27272A] flex items-center justify-center text-white">
                                 <Tag className="w-3.5 h-3.5" />
                             </div>
                             <div>
                                 <p className="font-medium text-white text-[13px]">{t.merchant}</p>
                                 <p className="text-[#71717A] flex items-center gap-1">
                                    {t.category || "Uncategorized"} 
                                    <span>&bull;</span> 
                                    {format(new Date(t.date), "MMM d, yyyy")}
                                 </p>
                             </div>
                          </div>
                          <div className="flex items-center gap-4">
                              <span className="font-medium text-white text-[13px]">-${t.amount.toFixed(2)}</span>
                              <button 
                                onClick={() => handleDelete(t.id)}
                                className="opacity-0 group-hover:opacity-100 text-[#71717A] hover:text-red-400 transition-all border-none outline-none cursor-pointer bg-transparent text-lg leading-none"
                              >
                                  &times;
                              </button>
                          </div>
                      </div>
                      ))}
                  </div>
               )}
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="bg-[#18181B] rounded-xl border border-[#27272A] p-5 sticky top-8 text-white">
              <h4 className="text-sm font-semibold mb-4">Quick Add</h4>
              <form onSubmit={handleAdd} className="space-y-4 text-xs">
                <div>
                  <label className="font-medium text-[#A1A1AA] mb-1.5 block">Merchant / Title</label>
                  <input 
                    type="text" 
                    name="merchant" 
                    required
                    className="w-full px-3 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all placeholder-[#3F3F46] text-white" 
                    placeholder="e.g. Whole Foods" 
                  />
                </div>
                <div>
                  <label className="font-medium text-[#A1A1AA] mb-1.5 block">Amount</label>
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
                    <label className="font-medium text-[#A1A1AA] mb-1.5 block">Date</label>
                    <input 
                      type="date" 
                      name="date" 
                      defaultValue={new Date().toISOString().split('T')[0]}
                      className="w-full px-3 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all text-white [color-scheme:dark]" 
                    />
                  </div>
                  <div>
                    <label className="font-medium text-[#A1A1AA] mb-1.5 block">Category</label>
                    <select 
                      name="category" 
                      className="w-full px-3 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all text-white appearance-none"
                    >
                      <option value="">Auto-categorize</option>
                      <option value="Housing">Housing</option>
                      <option value="Food">Food</option>
                      <option value="Transport">Transport</option>
                      <option value="Entertainment">Entertainment</option>
                      <option value="Utilities">Utilities</option>
                      <option value="Shopping">Shopping</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="font-medium text-[#A1A1AA] mb-1.5 block">Note (Optional)</label>
                  <input 
                    type="text" 
                    name="note" 
                    className="w-full px-3 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all placeholder-[#3F3F46] text-white" 
                    placeholder="Brief description..." 
                  />
                </div>
                
                <button 
                  type="submit" 
                  disabled={isAdding}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer border-none mt-2"
                >
                  {isAdding ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add Transaction"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </ViewTransition>
  );
}
