import React, { useState } from "react";
import { BrowserRouter as Router, Routes, Route, NavLink, Navigate } from "react-router";
import {
  LayoutDashboard, Sparkles, Wallet, Trophy, BookOpen,
  BarChart2, Bell, CreditCard, TrendingUp, Settings as SettingsIcon,
  Sun, Moon
} from "lucide-react";
import { cn } from "./lib/utils";
import Dashboard from "./views/Dashboard";
import AIChat from "./views/AIChat";
import Budgets from "./views/Budgets";
import Goals from "./views/Goals";
import Auth from "./views/Auth";
import Settings from "./views/Settings";
import BillReminders from "./views/BillReminders";
import DebtTracker from "./views/DebtTracker";
import NetWorth from "./views/NetWorth";
import SpendingAnalytics from "./views/SpendingAnalytics";
import Recommendations from "./views/Recommendations";
import Forecast from "./views/Forecast";
import Reports from "./views/Reports";
import TopNav from "./components/TopNav";

type Theme = "dark" | "light";

function Shell({
  children, onLogout, theme, onThemeToggle, userName, onNameChange
}: {
  children: React.ReactNode;
  onLogout: () => void;
  theme: Theme;
  onThemeToggle: () => void;
  userName: string;
  onNameChange: (n: string) => void;
}) {
  const navSections = [
    {
      label: "Main",
      items: [
        { to: "/", icon: LayoutDashboard, label: "Dashboard" },
        { to: "/budgets", icon: Wallet, label: "Budgets" },
        { to: "/goals", icon: Trophy, label: "Savings Goals" },
        { to: "/chat", icon: Sparkles, label: "AI Assistant" },
      ],
    },
    {
      label: "Finance Tools",
      items: [
        { to: "/analytics", icon: BarChart2, label: "Spending Analytics" },
        { to: "/recommendations", icon: Sparkles, label: "Recommendations" },
        { to: "/forecast", icon: TrendingUp, label: "Forecast" },
        { to: "/bills", icon: Bell, label: "Bill Reminders" },
        { to: "/debts", icon: CreditCard, label: "Debt Tracker" },
        { to: "/net-worth", icon: TrendingUp, label: "Net Worth" },
      ],
    },
    {
      label: "Library",
      items: [
        { to: "/reports", icon: BookOpen, label: "Reports" },
      ],
    },
  ];

  const isDark = theme === "dark";

  const sidebar = isDark
    ? "bg-[#0D0D0F] border-[#27272A] text-[#FAFAFA]"
    : "bg-white border-gray-200 text-gray-900";

  const navActive = isDark
    ? "bg-[#18181B] border-[#27272A] text-[#FAFAFA] font-medium"
    : "bg-blue-50 border-blue-100 text-blue-700 font-medium";

  const navInactive = isDark
    ? "text-[#A1A1AA] hover:text-white border-transparent"
    : "text-gray-500 hover:text-gray-900 border-transparent";

  const navIconActive = isDark ? "text-blue-400" : "text-blue-600";
  const navIconInactive = isDark ? "text-[#71717A]" : "text-gray-400";

  const sectionLabel = isDark ? "text-[#52525B]" : "text-gray-300";

  const userBorder = isDark ? "border-[#27272A]" : "border-gray-200";
  const userSub = isDark ? "text-[#A1A1AA]" : "text-gray-400";
  const logoutColor = isDark ? "text-[#71717A] hover:text-white" : "text-gray-400 hover:text-gray-900";

  const mainBg = isDark ? "bg-[#09090B]" : "bg-gray-50";

  return (
    <div className={`flex h-screen font-sans overflow-hidden select-none ${isDark ? "bg-[#09090B] text-[#FAFAFA]" : "bg-gray-50 text-gray-900"}`}>
      {/* Sidebar */}
      <aside className={`w-60 border-r flex flex-col py-5 px-4 ${sidebar}`}>
        {/* Logo */}
        <div className="flex items-center gap-2.5 mb-6 px-2">
          <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-900/30">
            <Sparkles className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="text-base font-semibold tracking-tight">medajal AI</span>
        </div>

        {/* Nav sections */}
        <nav className="flex-1 space-y-5 overflow-y-auto">
          {navSections.map(section => (
            <div key={section.label}>
              <p className={`text-[10px] font-semibold uppercase tracking-widest px-2 mb-1 ${sectionLabel}`}>
                {section.label}
              </p>
              <div className="space-y-0.5">
                {section.items.map(item => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-lg transition-all border",
                        isActive ? navActive : navInactive
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          className={cn("w-3.5 h-3.5", isActive ? navIconActive : navIconInactive)}
                          strokeWidth={isActive ? 2.5 : 2}
                        />
                        {item.label}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom: theme + user */}
        <div className={`mt-4 pt-4 border-t ${userBorder}`}>
          {/* Theme toggle */}
          <button
            onClick={onThemeToggle}
            className={cn(
              "w-full flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-lg transition-all border mb-2 cursor-pointer",
              isDark ? "border-transparent text-[#A1A1AA] hover:text-white hover:bg-[#18181B] hover:border-[#27272A]"
                     : "border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-100"
            )}
          >
            {isDark
              ? <><Sun className="w-3.5 h-3.5 text-yellow-400" /> Light Mode</>
              : <><Moon className="w-3.5 h-3.5 text-blue-500" /> Dark Mode</>}
          </button>

          {/* Settings link */}
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              cn("flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-lg transition-all border mb-3 cursor-pointer",
                isActive ? navActive : (isDark ? "border-transparent text-[#A1A1AA] hover:text-white" : "border-transparent text-gray-500 hover:text-gray-900")
              )
            }
          >
            {({ isActive }) => (
              <>
                <SettingsIcon className={cn("w-3.5 h-3.5", isActive ? navIconActive : navIconInactive)} strokeWidth={isActive ? 2.5 : 2} />
                Settings
              </>
            )}
          </NavLink>

          {/* User info */}
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-orange-400 to-pink-500 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{userName || "User"}</p>
              <p className={`text-[11px] truncate ${userSub}`}>Premium Plan</p>
            </div>
          </div>
          <button
            onClick={() => { localStorage.removeItem("token"); localStorage.removeItem("userName"); localStorage.removeItem("userEmail"); onLogout(); }}
            className={`mt-2 w-full text-xs transition-colors cursor-pointer text-left px-2 py-1 outline-none border-none bg-transparent rounded ${logoutColor}`}
          >
            Log out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className={`flex-1 flex flex-col overflow-hidden ${mainBg}`}>
        <TopNav
          theme={theme}
          userName={userName}
          onThemeToggle={onThemeToggle}
          onLogout={onLogout}
        />
        {children}
      </main>
    </div>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem("token"));
  const [theme, setTheme] = useState<Theme>((localStorage.getItem("theme") as Theme) || "dark");
  const [userName, setUserName] = useState(localStorage.getItem("userName") || "");

  function toggleTheme() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("theme", next);
  }

  function handleNameChange(name: string) {
    setUserName(name);
  }

  if (!isAuthenticated) {
    return <Auth onLogin={(name?: string) => {
      setIsAuthenticated(true);
      if (name) setUserName(name);
      else setUserName(localStorage.getItem("userName") || "");
    }} />;
  }

  return (
    <Router>
      <Shell
        theme={theme}
        onThemeToggle={toggleTheme}
        onLogout={() => {
          localStorage.removeItem("token");
          localStorage.removeItem("userName");
          localStorage.removeItem("userEmail");
          setIsAuthenticated(false);
        }}
        userName={userName}
        onNameChange={handleNameChange}
      >
        <Routes>
          <Route path="/" element={<Dashboard theme={theme} />} />
          <Route path="/budgets" element={<Budgets theme={theme} />} />
          <Route path="/goals" element={<Goals theme={theme} />} />
          <Route path="/chat" element={<AIChat theme={theme} />} />
          <Route path="/analytics" element={<SpendingAnalytics theme={theme} />} />
          <Route path="/recommendations" element={<Recommendations theme={theme} />} />
          <Route path="/forecast" element={<Forecast theme={theme} />} />
          <Route path="/reports" element={<Reports theme={theme} />} />
          <Route path="/bills" element={<BillReminders theme={theme} />} />
          <Route path="/debts" element={<DebtTracker theme={theme} />} />
          <Route path="/net-worth" element={<NetWorth theme={theme} />} />
          <Route path="/settings" element={<Settings theme={theme} onThemeToggle={toggleTheme} onNameChange={handleNameChange} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </Router>
  );
}
