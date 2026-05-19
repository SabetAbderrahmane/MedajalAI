import React, { useState, useEffect } from "react";
import { ViewTransition } from "../components/ViewTransition";
import { Plus, Trophy, Loader2 } from "lucide-react";

export default function Goals() {
  const [goals, setGoals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);

  const fetchGoals = () => {
    fetch("/api/data")
      .then((res) => res.json())
      .then((data) => {
        setGoals(data.goals || []);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const title = (form.elements.namedItem("title") as HTMLInputElement).value;
    const current = parseFloat((form.elements.namedItem("current") as HTMLInputElement).value) || 0;
    const target = parseFloat((form.elements.namedItem("target") as HTMLInputElement).value);

    setIsAdding(true);
    await fetch("/api/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, current, target }),
    });
    form.reset();
    setIsAdding(false);
    fetchGoals();
  };

  return (
    <ViewTransition className="flex-1 flex flex-col overflow-hidden h-full">
      <header className="h-16 border-b border-[#27272A] px-8 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2 text-sm text-[#A1A1AA]">
          <span>Workspace</span>
          <span className="text-[#3F3F46]">/</span>
          <span className="text-white">Savings Goals</span>
        </div>
      </header>

      <div className="flex-1 p-8 overflow-y-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-7xl mx-auto">
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-[#18181B] rounded-xl border border-[#27272A] p-5">
              <h4 className="text-sm font-semibold mb-6 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-emerald-500" />
                Active Goals
              </h4>
              {loading ? (
                <div className="flex items-center justify-center p-12">
                  <Loader2 className="w-6 h-6 animate-spin text-[#A1A1AA]" />
                </div>
              ) : goals.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 text-[#A1A1AA]">
                  <Trophy className="w-12 h-12 mb-4 opacity-20" />
                  <p className="text-sm">No savings goals yet.</p>
                </div>
              ) : (
                <div className="space-y-6 pb-2">
                  {goals.map((goal) => {
                    const progress = Math.min(100, Math.round((goal.current / goal.target) * 100)) || 0;
                    return (
                      <div key={goal.id} className="bg-[#27272A]/30 p-4 rounded-lg border border-[#3F3F46]">
                        <div className="flex justify-between mb-3 text-sm">
                          <span className="font-medium text-white">{goal.title}</span>
                          <span className="text-[#A1A1AA] font-medium text-xs">
                            ${goal.current.toLocaleString()} / ${goal.target.toLocaleString()}
                          </span>
                        </div>
                        <div className="w-full bg-[#27272A] h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-emerald-500 h-full rounded-full transition-all duration-1000 ease-out"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <div className="mt-2 text-right">
                          <span className="text-[10px] text-emerald-400 font-medium">{progress}% Achieved</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="bg-[#18181B] rounded-xl border border-[#27272A] p-5 sticky top-8 text-white">
              <h4 className="text-sm font-semibold mb-4 flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-500" />
                New Goal
              </h4>
              <form onSubmit={handleAddGoal} className="space-y-4 text-xs">
                <div>
                  <label className="font-medium text-[#A1A1AA] mb-1.5 block">Goal Title</label>
                  <input
                    type="text"
                    name="title"
                    required
                    className="w-full px-3 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-emerald-500 focus:outline-none transition-all placeholder-[#3F3F46] text-white"
                    placeholder="e.g. Europe Summer"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-medium text-[#A1A1AA] mb-1.5 block">Current Saved</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]">$</span>
                      <input
                        type="number"
                        name="current"
                        step="0.01"
                        className="w-full pl-7 pr-3 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-emerald-500 focus:outline-none transition-all placeholder-[#3F3F46] text-white"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-medium text-[#A1A1AA] mb-1.5 block">Target Amount</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]">$</span>
                      <input
                        type="number"
                        name="target"
                        step="0.01"
                        required
                        className="w-full pl-7 pr-3 py-2 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-emerald-500 focus:outline-none transition-all placeholder-[#3F3F46] text-white"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isAdding}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-md transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer border-none mt-2"
                >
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
