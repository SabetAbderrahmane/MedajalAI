import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Sparkles, ArrowRight, Loader2 } from "lucide-react";

type AuthProps = {
  onLogin: (name?: string) => void;
  theme?: "dark" | "light";
};

export default function Auth({ onLogin, theme = "dark" }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isDark = theme === "dark";
  const colors = {
    page: isDark ? "bg-[#09090B] text-[#FAFAFA]" : "bg-slate-50 text-slate-900",
    card: isDark ? "bg-[#18181B] border-[#27272A]" : "bg-white border-slate-200",
    title: isDark ? "text-white" : "text-slate-900",
    subtext: isDark ? "text-[#A1A1AA]" : "text-slate-500",
    input:
      isDark
        ? "bg-[#09090B] border-[#27272A] text-white placeholder-[#3F3F46]"
        : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400",
    link: isDark ? "text-blue-400 hover:text-blue-300" : "text-blue-600 hover:text-blue-500",
    success: isDark ? "text-emerald-400" : "text-emerald-600",
    danger: isDark ? "text-red-400" : "text-red-600",
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    const form = event.currentTarget;
    const email = (form.elements.namedItem("email") as HTMLInputElement).value;
    const password = (form.elements.namedItem("password") as HTMLInputElement).value;
    const name = !isLogin ? (form.elements.namedItem("name") as HTMLInputElement)?.value : undefined;

    try {
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/signup";
      const body = isLogin ? { email, password } : { name, email, password };
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || data.error || "Authentication failed");
      }

      if (isLogin) {
        localStorage.setItem("token", data.token);
        if (data.user?.name) {
          localStorage.setItem("userName", data.user.name);
        }
        if (data.user?.email) {
          localStorage.setItem("userEmail", data.user.email);
        }
        onLogin(data.user?.name);
      } else {
        setIsLogin(true);
        setError("Account created successfully. Please sign in.");
      }
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : "Authentication failed";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`relative flex h-screen w-full items-center justify-center overflow-hidden select-none ${colors.page}`}>
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-600/10 blur-[120px]" />

      <div className="relative z-10 w-full max-w-md p-8">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white shadow-lg shadow-blue-900/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <span className={`text-2xl font-semibold tracking-tight ${colors.title}`}>Medajal AI</span>
        </div>

        <div className={`${colors.card} relative min-h-[420px] overflow-hidden rounded-2xl border p-6 shadow-xl`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={isLogin ? "login" : "signup"}
              initial={{ opacity: 0, x: isLogin ? -20 : 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: isLogin ? 20 : -20 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="space-y-6"
            >
              <div className="text-center">
                <h2 className={`text-xl font-bold ${colors.title}`}>
                  {isLogin ? "Welcome back" : "Create an account"}
                </h2>
                <p className={`mt-1 text-sm ${colors.subtext}`}>
                  {isLogin ? "Enter your details to access your account." : "Start managing your finances intelligently."}
                </p>
                {error && (
                  <p className={`mt-2 text-xs ${error.includes("successfully") ? colors.success : colors.danger}`}>
                    {error}
                  </p>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {!isLogin && (
                  <div>
                    <label className={`mb-1.5 block text-xs font-medium ${colors.subtext}`}>Full Name</label>
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder="Alex Morgan"
                      className={`w-full rounded-lg border px-3 py-2.5 text-sm transition-all focus:border-blue-500 focus:outline-none ${colors.input}`}
                    />
                  </div>
                )}

                <div>
                  <label className={`mb-1.5 block text-xs font-medium ${colors.subtext}`}>Email</label>
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder="alex@example.com"
                    className={`w-full rounded-lg border px-3 py-2.5 text-sm transition-all focus:border-blue-500 focus:outline-none ${colors.input}`}
                  />
                </div>

                <div>
                  <label className={`mb-1.5 block text-xs font-medium ${colors.subtext}`}>Password</label>
                  <input
                    type="password"
                    name="password"
                    required
                    placeholder="********"
                    className={`w-full rounded-lg border px-3 py-2.5 text-sm transition-all focus:border-blue-500 focus:outline-none ${colors.input}`}
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-none bg-blue-600 py-2.5 font-medium text-white transition-all hover:bg-blue-700 disabled:opacity-50"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : isLogin ? "Sign In" : "Continue"}
                    {!loading && <ArrowRight className="h-4 w-4" />}
                  </button>
                </div>
              </form>

              <div className="pt-2 text-center">
                <p className={`text-xs ${colors.subtext}`}>
                  {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
                  <button
                    type="button"
                    onClick={() => setIsLogin((current) => !current)}
                    className={`cursor-pointer border-none bg-transparent font-medium transition-colors ${colors.link}`}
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
