import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Sparkles, ArrowRight, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";

export default function Auth({ onLogin }: { onLogin: () => void }) {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Simulate login/signup delay
    setTimeout(() => {
      setLoading(false);
      onLogin();
    }, 1000);
  };

  return (
    <div className="flex h-screen w-full items-center justify-center bg-[#09090B] text-[#FAFAFA] font-sans overflow-hidden select-none relative">
      {/* Background blobs */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-600/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md p-8 relative z-10">
        <div className="flex items-center gap-3 justify-center mb-8">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center font-bold italic shadow-lg shadow-blue-900/20 text-white">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-2xl font-semibold tracking-tight">Lumina.ai</span>
        </div>

        <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-6 shadow-xl relative overflow-hidden min-h-[420px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={isLogin ? "login" : "signup"}
              initial={{ opacity: 0, x: isLogin ? -20 : 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: isLogin ? 20 : -20 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="w-full h-full space-y-6"
            >
              <div className="text-center">
                <h2 className="text-xl font-bold">{isLogin ? "Welcome back" : "Create an account"}</h2>
                <p className="text-[#A1A1AA] text-sm mt-1">
                  {isLogin ? "Enter your details to access your account." : "Start managing your finances intelligently."}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {!isLogin && (
                  <div>
                    <label className="text-xs font-medium text-[#A1A1AA] mb-1.5 block">Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Alex Morgan"
                      className="w-full px-3 py-2.5 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all placeholder-[#3F3F46] text-sm text-white"
                    />
                  </div>
                )}
                <div>
                  <label className="text-xs font-medium text-[#A1A1AA] mb-1.5 block">Email</label>
                  <input
                    type="email"
                    required
                    placeholder="alex@example.com"
                    className="w-full px-3 py-2.5 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all placeholder-[#3F3F46] text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#A1A1AA] mb-1.5 block">Password</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    className="w-full px-3 py-2.5 bg-[#09090B] border border-[#27272A] rounded-lg focus:border-blue-500 focus:outline-none transition-all placeholder-[#3F3F46] text-sm text-white"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer border-none"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : isLogin ? "Sign In" : "Continue"}
                    {!loading && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </form>

              <div className="text-center pt-2">
                <p className="text-xs text-[#A1A1AA]">
                  {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
                  <button
                    onClick={() => setIsLogin(!isLogin)}
                    className="text-blue-400 hover:text-blue-300 font-medium transition-colors border-none bg-transparent cursor-pointer"
                  >
                    {isLogin ? "Sign up" : "Log in"}
                  </button>
                </p>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
