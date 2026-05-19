import React, { useState } from "react";
import { BrowserRouter as Router, Routes, Route, NavLink, Navigate } from "react-router";
import { 
  LayoutDashboard, 
  ArrowLeftRight, 
  Sparkles, 
  Wallet,
  Trophy,
  BookOpen
} from "lucide-react";
import { cn } from "./lib/utils";
import Dashboard from "./views/Dashboard";
import Transactions from "./views/Transactions";
import AIChat from "./views/AIChat";
import Budgets from "./views/Budgets";
import Goals from "./views/Goals";
import Auth from "./views/Auth";
import Resources from "./views/Resources";

// The overall application layout with Sidebar
function Shell({ children, onLogout }: { children: React.ReactNode, onLogout: () => void }) {
  const navItems = [
    { to: "/", icon: LayoutDashboard, label: "Dashboard" },
    { to: "/transactions", icon: ArrowLeftRight, label: "Transactions" },
    { to: "/budgets", icon: Wallet, label: "Budgets" },
    { to: "/goals", icon: Trophy, label: "Savings Goals" },
    { to: "/resources", icon: BookOpen, label: "Resources" },
    { to: "/chat", icon: Sparkles, label: "AI Assistant" },
  ];

  return (
    <div className="flex h-screen bg-[#09090B] text-[#FAFAFA] font-sans overflow-hidden select-none selection:bg-blue-600 selection:text-white">
      {/* Sidebar */}
      <aside className="w-64 border-r border-[#27272A] flex flex-col p-6">
        <div className="flex items-center gap-3 mb-10">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-bold italic shadow-lg shadow-blue-900/20 text-white">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-semibold tracking-tight">Lumina.ai</span>
        </div>

        <nav className="space-y-1 flex-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-3 py-2 text-sm transition-colors rounded-md",
                  isActive
                    ? "bg-[#18181B] border border-[#27272A] font-medium text-[#FAFAFA]"
                    : "text-[#A1A1AA] hover:text-white border border-transparent"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <div className={cn("flex items-center justify-center", isActive ? "text-blue-400" : "text-[#71717A]")}>
                     <item.icon className="w-4 h-4" strokeWidth={isActive ? 2.5 : 2} />
                  </div>
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        
        <div className="mt-auto border-t border-[#27272A] pt-6">
          <div className="flex items-center justify-between px-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-orange-400 to-pink-500"></div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-medium truncate">Alex Morgan</p>
                <p className="text-xs text-[#A1A1AA] truncate">Premium Plan</p>
              </div>
            </div>
          </div>
          <button onClick={onLogout} className="mt-4 w-full text-xs text-[#71717A] hover:text-white transition-colors cursor-pointer text-left px-3 outline-none border-none bg-transparent">Log out</button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {children}
      </main>
    </div>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  if (!isAuthenticated) {
    return <Auth onLogin={() => setIsAuthenticated(true)} />;
  }

  return (
    <Router>
      <Shell onLogout={() => setIsAuthenticated(false)}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/budgets" element={<Budgets />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/chat" element={<AIChat />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </Router>
  );
}
