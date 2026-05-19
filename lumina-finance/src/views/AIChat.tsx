import React, { useState, useRef, useEffect } from "react";
import { ViewTransition } from "../components/ViewTransition";
import { Sparkles, Send, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function AIChat() {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hi there. I'm Lumina, your personal financial advisor. How can I help you optimize your spending or reach your goals today?" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMessage })
      });
      const data = await res.json();
      
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: data.response || data.error || "Sorry, I encountered an issue." 
      }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: "assistant", content: "Failed to connect to the server." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ViewTransition className="flex-1 flex flex-col overflow-hidden h-full">
      <header className="h-16 border-b border-[#27272A] px-8 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2 text-sm text-[#A1A1AA]">
          <span>Workspace</span>
          <span className="text-[#3F3F46]">/</span>
          <span className="text-white">AI Assistant</span>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 md:p-8">
        <div className="max-w-4xl mx-auto h-full flex flex-col">
          <div className="flex-1 bg-[#18181B] rounded-xl border border-[#27272A] shadow-sm overflow-hidden flex flex-col relative h-[600px]">
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6">
              {messages.map((msg, i) => (
                <div key={i} className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
                  <div 
                     className={cn(
                       "max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm",
                       msg.role === "user" 
                         ? "bg-[#27272A] text-white rounded-br-none border border-[#3F3F46]" 
                         : "bg-transparent text-[#FAFAFA] border border-[#27272A] rounded-bl-none prose prose-invert prose-p:leading-relaxed prose-pre:bg-[#09090B] prose-pre:border prose-pre:border-[#27272A]"
                     )}
                  >
                      {msg.role === 'assistant' ? (
                          msg.content.split('\n').map((line, j) => (
                              <span key={j}>
                                  {line.startsWith('- ') ? (
                                      <li className="ml-4 list-disc marker:text-blue-500">{line.substring(2)}</li>
                                  ) : (
                                      line
                                  )}
                                  <br/>
                              </span>
                          ))
                      ) : (
                          msg.content
                      )}
                  </div>
                </div>
              ))}
              {loading && (
                 <div className="flex justify-start">
                   <div className="bg-transparent border border-[#27272A] rounded-2xl rounded-bl-none px-5 py-4 flex items-center gap-2 text-[#A1A1AA]">
                     <Loader2 className="w-4 h-4 animate-spin" />
                     <span className="text-[10px] font-bold uppercase tracking-widest animate-pulse">Thinking</span>
                   </div>
                 </div>
              )}
            </div>

            <div className="p-4 bg-[#18181B] border-t border-[#27272A] z-10 w-full">
              <form onSubmit={handleSend} className="relative flex items-center max-w-3xl mx-auto w-full">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask Lumina anything..."
                  className="w-full pl-4 pr-12 py-2.5 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all placeholder-[#3F3F46] shadow-sm text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  className="absolute right-2 p-1.5 flex items-center justify-center text-[#71717A] hover:text-white transition-colors disabled:opacity-50 cursor-pointer bg-transparent border-none outline-none"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
              <div className="flex justify-center gap-4 mt-3 text-[10px] font-medium text-[#71717A] uppercase tracking-wider">
                <button onClick={() => setInput("Where did I overspend this month?")} className="hover:text-white transition-colors bg-transparent border-none outline-none cursor-pointer">"Where did I overspend?"</button>
                <button onClick={() => setInput("How can I save 20% more?")} className="hover:text-white transition-colors bg-transparent border-none outline-none cursor-pointer">"How can I save 20% more?"</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ViewTransition>
  );
}
