import React, { useState, useEffect } from "react";
import { Bell, Plus, Trash2, CheckCircle, Circle, Calendar, DollarSign } from "lucide-react";
import { authFetch } from "../lib/api";

interface Bill {
  id: string;
  title: string;
  amount: number;
  due_day: number;
  category: string;
  is_paid: number;
}

interface BillRemindersProps { theme: "dark" | "light" }

export default function BillReminders({ theme }: BillRemindersProps) {
  const [bills, setBills] = useState<Bill[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", amount: "", due_day: "", category: "Utilities" });

  useEffect(() => { authFetch("/api/bills").then(r => r.json()).then(setBills); }, []);

  async function addBill(e: React.FormEvent) {
    e.preventDefault();
    const res = await authFetch("/api/bills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, amount: parseFloat(form.amount), due_day: parseInt(form.due_day) }),
    });
    const bill = await res.json();
    setBills(p => [...p, bill]);
    setForm({ title: "", amount: "", due_day: "", category: "Utilities" });
    setShowForm(false);
  }

  async function togglePaid(bill: Bill) {
    await authFetch(`/api/bills/${bill.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_paid: bill.is_paid ? 0 : 1 }),
    });
    setBills(p => p.map(b => b.id === bill.id ? { ...b, is_paid: b.is_paid ? 0 : 1 } : b));
  }

  async function deleteBill(id: string) {
    await authFetch(`/api/bills/${id}`, { method: "DELETE" });
    setBills(p => p.filter(b => b.id !== id));
  }

  const today = new Date().getDate();
  const totalMonthly = bills.reduce((s, b) => s + Number(b.amount), 0);
  const totalPaid = bills.filter(b => b.is_paid).reduce((s, b) => s + Number(b.amount), 0);
  const upcoming = bills.filter(b => !b.is_paid && b.due_day >= today).sort((a, b) => a.due_day - b.due_day);
  const overdue = bills.filter(b => !b.is_paid && b.due_day < today);

  const c = {
    bg: theme === "dark" ? "bg-[#09090B]" : "bg-gray-50",
    card: theme === "dark" ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200 shadow-sm",
    text: theme === "dark" ? "text-[#FAFAFA]" : "text-gray-900",
    sub: theme === "dark" ? "text-[#71717A]" : "text-gray-400",
    muted: theme === "dark" ? "text-[#A1A1AA]" : "text-gray-500",
    input: theme === "dark" ? "bg-[#09090B] border-[#27272A] text-white placeholder-[#3F3F46]" : "bg-gray-50 border-gray-200 text-gray-900",
    row: theme === "dark" ? "hover:bg-[#27272A]/40" : "hover:bg-gray-50",
  };

  const categories = ["Utilities", "Rent", "Insurance", "Subscriptions", "Loans", "Other"];

  return (
    <div className={`flex-1 overflow-y-auto px-6 py-6 ${c.bg}`}>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`text-2xl font-bold ${c.text}`}>Bill Reminders</h1>
            <p className={`text-sm mt-1 ${c.sub}`}>Track recurring bills and never miss a payment.</p>
          </div>
          <button onClick={() => setShowForm(p => !p)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-all cursor-pointer border-none">
            <Plus className="w-4 h-4" /> Add Bill
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Monthly Total", value: `$${totalMonthly.toFixed(2)}`, icon: DollarSign, color: "text-blue-400" },
            { label: "Paid This Month", value: `$${totalPaid.toFixed(2)}`, icon: CheckCircle, color: "text-emerald-400" },
            { label: "Overdue Bills", value: overdue.length, icon: Bell, color: "text-red-400" },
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

        {/* Add Form */}
        {showForm && (
          <div className={`${c.card} border rounded-2xl p-5`}>
            <h2 className={`text-sm font-semibold mb-4 ${c.text}`}>New Bill</h2>
            <form onSubmit={addBill} className="grid grid-cols-2 gap-3">
              <input required value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                placeholder="Bill name" className={`col-span-2 px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`} />
              <input required type="number" value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                placeholder="Amount ($)" className={`px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`} />
              <input required type="number" min="1" max="31" value={form.due_day} onChange={e => setForm(p => ({ ...p, due_day: e.target.value }))}
                placeholder="Due day (1–31)" className={`px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`} />
              <select value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
                className={`col-span-2 px-3 py-2.5 rounded-lg text-sm border focus:outline-none focus:border-blue-500 transition-all ${c.input}`}>
                {categories.map(cat => <option key={cat}>{cat}</option>)}
              </select>
              <div className="col-span-2 flex gap-2">
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-all cursor-pointer border-none">Add</button>
                <button type="button" onClick={() => setShowForm(false)} className={`px-4 py-2 text-sm rounded-lg transition-all cursor-pointer border ${theme === "dark" ? "border-[#27272A] text-[#A1A1AA] hover:text-white bg-transparent" : "border-gray-200 text-gray-600 hover:text-gray-900 bg-transparent"}`}>Cancel</button>
              </div>
            </form>
          </div>
        )}

        {/* Overdue */}
        {overdue.length > 0 && (
          <div className={`${c.card} border rounded-2xl overflow-hidden`}>
            <div className="px-5 py-4 border-b border-red-500/20 flex items-center gap-2">
              <Bell className="w-4 h-4 text-red-400" />
              <span className={`text-sm font-semibold text-red-400`}>Overdue ({overdue.length})</span>
            </div>
            {overdue.map(bill => (
              <BillRow key={bill.id} bill={bill} today={today} onToggle={togglePaid} onDelete={deleteBill} c={c} theme={theme} />
            ))}
          </div>
        )}

        {/* Upcoming */}
        <div className={`${c.card} border rounded-2xl overflow-hidden`}>
          <div className={`px-5 py-4 border-b ${theme === "dark" ? "border-[#27272A]" : "border-gray-100"} flex items-center gap-2`}>
            <Calendar className="w-4 h-4 text-blue-400" />
            <span className={`text-sm font-semibold ${c.text}`}>Upcoming</span>
          </div>
          {upcoming.length === 0 && <p className={`text-sm ${c.sub} px-5 py-8 text-center`}>All bills paid!</p>}
          {upcoming.map(bill => (
            <BillRow key={bill.id} bill={bill} today={today} onToggle={togglePaid} onDelete={deleteBill} c={c} theme={theme} />
          ))}
        </div>

        {/* Paid */}
        {bills.filter(b => b.is_paid).length > 0 && (
          <div className={`${c.card} border rounded-2xl overflow-hidden`}>
            <div className={`px-5 py-4 border-b ${theme === "dark" ? "border-[#27272A]" : "border-gray-100"} flex items-center gap-2`}>
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span className={`text-sm font-semibold ${c.text}`}>Paid</span>
            </div>
            {bills.filter(b => b.is_paid).map(bill => (
              <BillRow key={bill.id} bill={bill} today={today} onToggle={togglePaid} onDelete={deleteBill} c={c} theme={theme} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function BillRow({ bill, today, onToggle, onDelete, c, theme }: any) {
  const daysUntil = bill.due_day - today;
  const isOverdue = !bill.is_paid && daysUntil < 0;
  return (
    <div className={`flex items-center gap-4 px-5 py-3.5 transition-colors border-b last:border-0 ${theme === "dark" ? "border-[#27272A]/50" : "border-gray-50"} ${c.row}`}>
      <button onClick={() => onToggle(bill)} className="cursor-pointer flex-shrink-0 bg-transparent border-none p-0">
        {bill.is_paid
          ? <CheckCircle className="w-5 h-5 text-emerald-400" />
          : <Circle className={`w-5 h-5 ${isOverdue ? "text-red-400" : "text-[#3F3F46]"}`} />}
      </button>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium truncate ${bill.is_paid ? "line-through opacity-50" : ""} ${c.text}`}>{bill.title}</p>
        <p className={`text-xs ${c.sub}`}>{bill.category} · Due day {bill.due_day}</p>
      </div>
      <div className="text-right">
        <p className={`text-sm font-semibold ${c.text}`}>${Number(bill.amount).toFixed(2)}</p>
        {!bill.is_paid && (
          <p className={`text-xs ${isOverdue ? "text-red-400" : daysUntil <= 3 ? "text-yellow-400" : c.sub}`}>
            {isOverdue ? `${Math.abs(daysUntil)}d overdue` : daysUntil === 0 ? "Due today" : `${daysUntil}d left`}
          </p>
        )}
      </div>
      <button onClick={() => onDelete(bill.id)} className="cursor-pointer bg-transparent border-none p-1 opacity-30 hover:opacity-100 transition-opacity">
        <Trash2 className="w-4 h-4 text-red-400" />
      </button>
    </div>
  );
}
