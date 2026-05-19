import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { ViewTransition } from "../components/ViewTransition";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { ArrowUpRight, ArrowDownRight, Activity, Loader2, X } from "lucide-react";

export default function Dashboard() {
  const [data, setData] = useState<{ transactions: any[], stats: any } | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetch("/api/data")
      .then(res => res.json())
      .then(res => {
        setData(res);
      });
  }, []);

  const handleAddTransaction = async (e: React.FormEvent) => {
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
    setIsAdding(false);
    setIsModalOpen(false);
    
    // Refresh data
    fetch("/api/data")
      .then(res => res.json())
      .then(res => setData(res));
  };

  // Mock chart data for now
  const chartData = [
    { name: "Mon", value: 2400 },
    { name: "Tue", value: 1398 },
    { name: "Wed", value: 9800 },
    { name: "Thu", value: 3908 },
    { name: "Fri", value: 4800 },
    { name: "Sat", value: 3800 },
    { name: "Sun", value: 4300 },
  ];

  const totalBalance = 24892.50;
  const monthlyIncome = 8450.00;
  const monthlyExpenses = 3240.20;

  return (
    <ViewTransition className="flex-1 flex flex-col overflow-hidden h-full">
      <header className="h-16 border-b border-[#27272A] px-8 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2 text-sm text-[#A1A1AA]">
          <span>Workspace</span>
          <span className="text-[#3F3F46]">/</span>
          <span className="text-white">Overview</span>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium border-none">
          <div className="bg-[#18181B] px-3 py-1.5 rounded-full border border-[#27272A] flex items-center gap-2 text-white">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            AI Synced 4m ago
          </div>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-md transition-colors shadow-sm cursor-pointer outline-none border-none"
          >
            + New Entry
          </button>
        </div>
      </header>

      <div className="flex-1 p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-y-auto">
        <section className="lg:col-span-8 space-y-6">
          {/* Stats Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard title="Total Balance" value={totalBalance} trend="+2.4% vs last month" type="positive" />
            <StatCard title="Monthly Spend" value={monthlyExpenses} trend="-2.1% vs last month" type="negative" />
            <StatCard title="Total Savings" value={monthlyIncome} trend="+4.2% vs last month" type="positive" />
          </div>

          <div className="grid grid-cols-1 gap-6">
            {/* Chart View */}
            <div className="bg-[#18181B] rounded-xl border border-[#27272A] p-6 flex flex-col relative overflow-hidden h-[360px]">
              <div className="flex justify-between items-center mb-6 z-10">
                <h3 className="font-semibold text-sm">Spending Activity</h3>
                <div className="flex gap-2 text-[10px]">
                  <span className="px-2 py-1 bg-[#27272A] rounded cursor-pointer">7D</span>
                  <span className="px-2 py-1 text-[#71717A] cursor-pointer">1M</span>
                  <span className="px-2 py-1 text-[#71717A] cursor-pointer">1Y</span>
                </div>
              </div>
              <div className="h-full w-full z-10 -ml-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 0, left: 0, right: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                    <XAxis dataKey="name" stroke="#71717A" fontSize={10} tickLine={false} axisLine={false} dy={10} />
                    <YAxis stroke="#71717A" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(value) => `$${value}`} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#18181B', border: '1px solid #3F3F46', borderRadius: '8px', fontSize: '12px' }}
                      itemStyle={{ color: '#FAFAFA' }}
                    />
                    <Area type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorValue)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>

        {/* AI Insight Card */}
        <aside className="lg:col-span-4 bg-[#18181B] border border-[#27272A] rounded-xl flex flex-col p-6 space-y-6">
          <div className="flex items-center gap-2 text-blue-400">
            <div className="w-5 h-5 flex items-center justify-center">
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-ping"></div>
            </div>
            <h4 className="text-sm font-bold uppercase tracking-widest">AI Insights</h4>
          </div>
          <div className="space-y-4 flex-1">
            <div className="p-4 bg-blue-900/10 border border-blue-500/20 rounded-lg">
              <p className="text-xs leading-relaxed text-blue-100">
                You've spent <span className="font-bold">240 less</span> on dining out compared to last month. If you continue this trend, you'll reach your 'Europe Summer' goal 2 weeks early.
              </p>
            </div>
            <div className="p-4 bg-[#27272A]/50 border border-[#3F3F46] rounded-lg">
              <p className="text-xs font-semibold mb-2 text-white">Anomalous Activity</p>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Higher than usual utilities bill detected ($210 vs $145 avg). Would you like me to check for potential errors?
              </p>
              <button className="mt-3 text-[10px] font-bold text-white bg-[#3F3F46] hover:bg-[#52525B] transition-colors cursor-pointer outline-none border-none px-3 py-1 rounded">
                Analyze bill
              </button>
            </div>
          </div>
          <div className="mt-auto pt-4 border-t border-[#27272A]">
            <button className="w-full py-2 rounded-lg bg-[#27272A] hover:bg-[#3F3F46] text-xs font-medium transition-colors text-white border-none outline-none cursor-pointer">
              Ask Lumina to rebalance
            </button>
          </div>
        </aside>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-[#18181B] border border-[#27272A] rounded-xl w-full max-w-md shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-[#27272A]">
              <h3 className="text-lg font-semibold text-white">Add Entry</h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-[#A1A1AA] hover:text-white transition-colors bg-transparent border-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5">
              <form onSubmit={handleAddTransaction} className="space-y-4 text-sm">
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
                
                <div className="pt-2">
                  <button 
                    type="submit" 
                    disabled={isAdding}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer border-none"
                  >
                    {isAdding ? <Loader2 className="w-5 h-5 animate-spin" /> : "Save Entry"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </ViewTransition>
  );
}

function StatCard({ title, value, trend, type }: { title: string, value: number, trend: string, type: 'positive' | 'negative' }) {
  return (
    <div className="bg-[#18181B] p-4 rounded-xl border border-[#27272A] shadow-sm">
      <p className="text-xs text-[#A1A1AA] mb-1 uppercase tracking-wider">{title}</p>
      <h3 className="text-2xl font-bold text-white">
        ${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}
      </h3>
      <p className={`text-[10px] mt-1 ${type === 'positive' ? 'text-emerald-400' : 'text-blue-400'}`}>
        {trend}
      </p>
    </div>
  );
}
