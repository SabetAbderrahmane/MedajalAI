import React, { useState, useRef, useEffect } from "react";
import { ViewTransition } from "../components/ViewTransition";
import { Sparkles, Send, Loader2, RotateCcw, TrendingUp, PiggyBank, CreditCard, Target, BarChart2, Lightbulb } from "lucide-react";
import { cn } from "../lib/utils";
import { authFetch } from "../lib/api";

interface Message { role: "user" | "assistant"; content: string; ts?: Date }

const PROMPT_CATEGORIES = [
  {
    icon: BarChart2, label: "Spending", color: "text-blue-400",
    prompts: [
      "Where did I overspend this month?",
      "What's my biggest expense category?",
      "Show me my top 3 spending habits",
      "Compare my income vs spending",
    ]
  },
  {
    icon: PiggyBank, label: "Saving", color: "text-emerald-400",
    prompts: [
      "How can I save 20% more per month?",
      "Give me a 3-month savings plan",
      "What expenses can I cut first?",
      "How much should I save for an emergency fund?",
    ]
  },
  {
    icon: Target, label: "Goals", color: "text-purple-400",
    prompts: [
      "Help me plan a vacation budget",
      "How long to save $10,000?",
      "Suggest a realistic savings goal for me",
      "What's the 50/30/20 rule for my income?",
    ]
  },
  {
    icon: CreditCard, label: "Debt", color: "text-red-400",
    prompts: [
      "Should I use avalanche or snowball method?",
      "How much interest am I losing to debt?",
      "Give me a debt payoff schedule",
      "How to stay debt-free long term?",
    ]
  },
  {
    icon: TrendingUp, label: "Investing", color: "text-yellow-400",
    prompts: [
      "What % of my income should I invest?",
      "Explain index funds simply",
      "What's a good first investment?",
      "How to build wealth on a budget?",
    ]
  },
  {
    icon: Lightbulb, label: "Tips", color: "text-orange-400",
    prompts: [
      "Give me 5 quick money tips",
      "What financial habits should I build?",
      "How to stop impulse spending?",
      "Review my financial health",
    ]
  },
];

function renderMarkdown(text: string) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    if (line.startsWith("### ")) return <h3 key={i} className="font-bold text-sm mt-2 mb-1">{line.slice(4)}</h3>;
    if (line.startsWith("## ")) return <h2 key={i} className="font-bold text-base mt-3 mb-1">{line.slice(3)}</h2>;
    if (line.startsWith("# ")) return <h1 key={i} className="font-bold text-lg mt-3 mb-1">{line.slice(2)}</h1>;
    if (line.startsWith("- ") || line.startsWith("* "))
      return <li key={i} className="ml-4 list-disc marker:text-blue-400 leading-relaxed">{formatInline(line.slice(2))}</li>;
    if (/^\d+\.\s/.test(line))
      return <li key={i} className="ml-4 list-decimal marker:text-blue-400 leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ""))}</li>;
    if (line.trim() === "") return <br key={i} />;
    return <p key={i} className="leading-relaxed">{formatInline(line)}</p>;
  });
}

function formatInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={i}>{part.slice(1, -1)}</em>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={i} className="px-1 py-0.5 bg-blue-500/10 rounded text-blue-400 text-xs font-mono">{part.slice(1, -1)}</code>;
    return part;
  });
}

export default function AIChat({ theme = "dark" }: { theme?: "dark" | "light" }) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hi there! I'm **Medajal AI**, your personal financial AI advisor.\n\nI have full access to your transactions, budgets, goals, bills, and debts. Ask me anything — I'll give you real, personalized insights.\n\n**Try one of the suggested prompts below** or type your own question!",
      ts: new Date()
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState(0);
  const [showPrompts, setShowPrompts] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isDark = theme === "dark";
  const c = {
    bg:       isDark ? "bg-[#09090B]"         : "bg-gray-50",
    header:   isDark ? "border-[#27272A]"     : "border-gray-200",
    sep:      isDark ? "text-[#3F3F46]"       : "text-gray-300",
    breadcrumb: isDark ? "text-[#A1A1AA]"    : "text-gray-400",
    active:   isDark ? "text-white"           : "text-gray-900",
    chatBg:   isDark ? "bg-[#18181B]"         : "bg-white",
    chatBorder: isDark ? "border-[#27272A]"  : "border-gray-200",
    userBubble: isDark ? "bg-[#27272A] border-[#3F3F46] text-white" : "bg-blue-600 text-white border-transparent",
    aiBubble: isDark ? "bg-transparent border-[#27272A] text-[#FAFAFA]" : "bg-gray-50 border-gray-200 text-gray-800",
    input:    isDark ? "bg-[#09090B] border-[#27272A] text-white placeholder-[#3F3F46] focus:border-blue-500" : "bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-blue-500",
    catTab:   (active: boolean) => active
      ? (isDark ? "bg-[#27272A] text-white border-[#3F3F46]" : "bg-blue-50 text-blue-700 border-blue-200")
      : (isDark ? "text-[#71717A] border-transparent hover:text-white" : "text-gray-400 border-transparent hover:text-gray-700"),
    promptBtn: isDark ? "bg-[#27272A]/60 hover:bg-[#27272A] border-[#3F3F46] text-[#A1A1AA] hover:text-white" : "bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-600 hover:text-gray-900",
    typingDot: isDark ? "bg-[#71717A]"       : "bg-gray-300",
    footer:   isDark ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200",
    sendBtn:  isDark ? "text-[#71717A] hover:text-white" : "text-gray-400 hover:text-blue-600",
    time:     isDark ? "text-[#52525B]"      : "text-gray-300",
    panelBg:  isDark ? "bg-[#0F0F12] border-[#27272A]" : "bg-gray-50 border-gray-200",
  };

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading]);

  const send = async (text: string) => {
    if (!text.trim() || loading) return;
    setInput("");
    setShowPrompts(false);
    setMessages(prev => [...prev, { role: "user", content: text, ts: new Date() }]);
    setLoading(true);

    try {
      const res = await authFetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: "assistant", content: data.response || data.detail || data.error || "Sorry, I encountered an issue.", ts: new Date() }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "Failed to connect to the server. Please try again.", ts: new Date() }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); send(input); };

  const Cat = PROMPT_CATEGORIES[activeCategory];

  return (
    <ViewTransition className="flex-1 flex flex-col overflow-hidden h-full">
      <header className={`h-16 border-b ${c.header} px-8 flex items-center justify-between flex-shrink-0`}>
        <div className={`flex items-center gap-2 text-sm ${c.breadcrumb}`}>
          <span>Workspace</span>
          <span className={c.sep}>/</span>
          <span className={c.active}>AI Assistant</span>
        </div>
        <div className="flex items-center gap-3">
          <div className={`flex items-center gap-1.5 text-xs ${c.breadcrumb}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Medajal AI · Online
          </div>
          <button onClick={() => { setMessages([{ role: "assistant", content: "Hi! I'm **Medajal AI**. How can I help you today?", ts: new Date() }]); setShowPrompts(true); }}
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border cursor-pointer transition-all ${isDark ? "border-[#27272A] text-[#71717A] hover:text-white bg-transparent" : "border-gray-200 text-gray-400 hover:text-gray-700 bg-transparent"}`}>
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>
      </header>

      <div className={`flex-1 flex overflow-hidden ${c.bg}`}>
        {/* Chat Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-5">

            {/* Welcome / Prompt Panel */}
            {showPrompts && (
              <div className={`${c.panelBg} border rounded-2xl p-5 mb-2`}>
                <p className={`text-xs font-semibold uppercase tracking-widest mb-3 ${c.breadcrumb}`}>Quick Actions</p>
                {/* Category tabs */}
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {PROMPT_CATEGORIES.map((cat, i) => (
                    <button key={cat.label} onClick={() => setActiveCategory(i)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${c.catTab(i === activeCategory)}`}>
                      <cat.icon className={`w-3 h-3 ${i === activeCategory ? cat.color : ""}`} />
                      {cat.label}
                    </button>
                  ))}
                </div>
                {/* Prompts grid */}
                <div className="grid grid-cols-2 gap-2">
                  {Cat.prompts.map(p => (
                    <button key={p} onClick={() => send(p)}
                      className={`text-left text-xs px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${c.promptBtn}`}>
                      <Cat.icon className={`w-3 h-3 mb-1 ${Cat.color}`} />
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            {messages.map((msg, i) => (
              <div key={i} className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "justify-start")}>
                {msg.role === "assistant" && (
                  <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0 mt-1">
                    <Sparkles className="w-3.5 h-3.5 text-white" />
                  </div>
                )}
                <div className={cn("max-w-[75%] flex flex-col", msg.role === "user" ? "items-end" : "items-start")}>
                  <div className={cn(
                    "rounded-2xl px-4 py-3 text-sm border",
                    msg.role === "user" ? `${c.userBubble} rounded-br-none` : `${c.aiBubble} rounded-bl-none`
                  )}>
                    {msg.role === "assistant"
                      ? <div className="space-y-0.5">{renderMarkdown(msg.content)}</div>
                      : msg.content
                    }
                  </div>
                  {msg.ts && (
                    <span className={`text-[10px] mt-1 px-1 ${c.time}`}>
                      {msg.ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </div>
                {msg.role === "user" && (
                  <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-orange-400 to-pink-500 flex-shrink-0 mt-1" />
                )}
              </div>
            ))}

            {/* Typing indicator */}
            {loading && (
              <div className="flex gap-3 justify-start">
                <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-white" />
                </div>
                <div className={cn("rounded-2xl rounded-bl-none px-5 py-4 border flex items-center gap-1.5", c.aiBubble)}>
                  {[0,1,2].map(i => (
                    <span key={i} className={`w-1.5 h-1.5 rounded-full ${c.typingDot} animate-bounce`}
                      style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Input bar */}
          <div className={`p-4 border-t ${c.footer}`}>
            {/* Quick prompt chips */}
            <div className="flex gap-2 mb-3 overflow-x-auto pb-1 scrollbar-hide">
              {["Review my finances", "Help me save more", "Debt payoff plan", "Investment advice", "Budget tips"].map(p => (
                <button key={p} onClick={() => send(p)}
                  className={`flex-shrink-0 text-[11px] px-3 py-1.5 rounded-full border transition-all cursor-pointer ${c.promptBtn}`}>
                  {p}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="relative flex items-center max-w-4xl mx-auto">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Ask Medajal AI anything about your finances..."
                className={`w-full pl-4 pr-12 py-3 border rounded-xl focus:outline-none transition-all text-sm ${c.input}`}
              />
              <button type="submit" disabled={!input.trim() || loading}
                className={`absolute right-3 p-1.5 flex items-center justify-center transition-colors disabled:opacity-30 cursor-pointer bg-transparent border-none outline-none ${c.sendBtn}`}>
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Capabilities Panel */}
        <div className={`hidden xl:flex w-64 flex-col border-l ${c.header} p-4 ${isDark ? "bg-[#0D0D0F]" : "bg-gray-50"} overflow-y-auto`}>
          <p className={`text-[10px] font-semibold uppercase tracking-widest mb-4 ${c.breadcrumb}`}>What Medajal AI can do</p>
          {[
            { icon: BarChart2, title: "Spending Analysis", desc: "Identify patterns and overspending", color: "text-blue-400" },
            { icon: PiggyBank, title: "Savings Plans", desc: "Personalized month-by-month plans", color: "text-emerald-400" },
            { icon: Target, title: "Goal Planning", desc: "Timelines and strategies for goals", color: "text-purple-400" },
            { icon: CreditCard, title: "Debt Strategy", desc: "Avalanche & snowball calculations", color: "text-red-400" },
            { icon: TrendingUp, title: "Wealth Building", desc: "Investment basics and allocation", color: "text-yellow-400" },
            { icon: Lightbulb, title: "Smart Tips", desc: "Actionable daily money habits", color: "text-orange-400" },
          ].map(item => (
            <div key={item.title} className={`flex items-start gap-2.5 p-3 rounded-xl mb-2 border ${isDark ? "border-[#1F1F23] bg-[#18181B]" : "border-gray-100 bg-white"}`}>
              <item.icon className={`w-4 h-4 ${item.color} flex-shrink-0 mt-0.5`} />
              <div>
                <p className={`text-xs font-semibold ${c.active}`}>{item.title}</p>
                <p className={`text-[10px] mt-0.5 ${c.breadcrumb}`}>{item.desc}</p>
              </div>
            </div>
          ))}
          <div className={`mt-3 p-3 rounded-xl border ${isDark ? "border-blue-500/20 bg-blue-500/5" : "border-blue-100 bg-blue-50"}`}>
            <p className="text-[10px] text-blue-400 font-semibold mb-1">Context Aware</p>
            <p className={`text-[10px] ${c.breadcrumb}`}>Medajal AI reads your real transactions, budgets, goals, bills & debts to give accurate personalized advice.</p>
          </div>
        </div>
      </div>
    </ViewTransition>
  );
}
