import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { Bell, User, Settings, LogOut, ChevronRight, AlertTriangle, AlertCircle, Info, X, Sun, Moon, Check } from "lucide-react";
import { cn } from "../lib/utils";
import { authFetch } from "../lib/api";

interface Notification {
  id: string;
  type: "urgent" | "warning" | "info";
  category: string;
  title: string;
  message: string;
  action: string;
}

interface TopNavProps {
  theme: "dark" | "light";
  userName: string;
  onThemeToggle: () => void;
  onLogout: () => void;
}

const PAGE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/budgets": "Budgets",
  "/goals": "Savings Goals",
  "/chat": "AI Assistant",
  "/analytics": "Spending Analytics",
  "/recommendations": "Recommendations",
  "/forecast": "Spending Forecast",
  "/reports": "Reports",
  "/bills": "Bill Reminders",
  "/debts": "Debt Tracker",
  "/net-worth": "Net Worth",
  "/settings": "Settings",
};

const TYPE_CONFIG = {
  urgent: { icon: AlertCircle, color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20", dot: "bg-red-500" },
  warning: { icon: AlertTriangle, color: "text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/20", dot: "bg-yellow-500" },
  info: { icon: Info, color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20", dot: "bg-blue-400" },
};

export default function TopNav({ theme, userName, onThemeToggle, onLogout }: TopNavProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const isDark = theme === "dark";

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set(JSON.parse(localStorage.getItem("dismissed_notifs") || "[]")));
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const notifsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const pageTitle = PAGE_TITLES[location.pathname] || "Dashboard";
  const userEmail = localStorage.getItem("userEmail") || "";
  const initials = (userName || "U").charAt(0).toUpperCase();

  // Fetch notifications
  useEffect(() => {
    authFetch("/api/notifications").then(r => r.json()).then(setNotifications).catch(() => {});
    const interval = setInterval(() => {
      authFetch("/api/notifications").then(r => r.json()).then(setNotifications).catch(() => {});
    }, 60000); // refresh every minute
    return () => clearInterval(interval);
  }, []);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (notifsRef.current && !notifsRef.current.contains(e.target as Node)) setShowNotifs(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setShowProfile(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const activeNotifs = notifications.filter(n => !dismissed.has(n.id));
  const urgentCount = activeNotifs.filter(n => n.type === "urgent").length;
  const totalCount = activeNotifs.length;

  function dismiss(id: string) {
    const next = new Set([...dismissed, id]);
    setDismissed(next);
    localStorage.setItem("dismissed_notifs", JSON.stringify([...next]));
  }

  function dismissAll() {
    const next = new Set([...dismissed, ...activeNotifs.map(n => n.id)]);
    setDismissed(next);
    localStorage.setItem("dismissed_notifs", JSON.stringify([...next]));
  }

  function goToAction(action: string) {
    navigate(action);
    setShowNotifs(false);
  }

  const c = {
    nav: isDark ? "bg-[#0D0D0F]/80 border-[#27272A]" : "bg-white/80 border-gray-200",
    title: isDark ? "text-[#FAFAFA]" : "text-gray-900",
    sub: isDark ? "text-[#71717A]" : "text-gray-400",
    btn: isDark ? "text-[#71717A] hover:text-white hover:bg-[#27272A]" : "text-gray-400 hover:text-gray-900 hover:bg-gray-100",
    panel: isDark ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200",
    panelHead: isDark ? "border-[#27272A]" : "border-gray-100",
    item: isDark ? "hover:bg-[#27272A]/60" : "hover:bg-gray-50",
    itemText: isDark ? "text-[#FAFAFA]" : "text-gray-900",
    itemSub: isDark ? "text-[#71717A]" : "text-gray-500",
    divider: isDark ? "border-[#27272A]" : "border-gray-100",
    menuItem: isDark ? "text-[#A1A1AA] hover:text-white hover:bg-[#27272A]" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50",
    badge: urgentCount > 0 ? "bg-red-500" : "bg-blue-500",
    separator: isDark ? "bg-[#27272A]" : "bg-gray-100",
  };

  return (
    <div className={`h-14 flex-shrink-0 flex items-center justify-between px-6 border-b backdrop-blur-sm ${c.nav} relative z-40`}>
      {/* Left — Page title */}
      <div>
        <h1 className={`text-sm font-semibold ${c.title}`}>{pageTitle}</h1>
        <p className={`text-[11px] ${c.sub}`}>
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </p>
      </div>

      {/* Right — actions */}
      <div className="flex items-center gap-1">

        {/* Theme toggle */}
        <button onClick={onThemeToggle}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer border-none ${c.btn}`}
          title={isDark ? "Switch to Light" : "Switch to Dark"}>
          {isDark ? <Sun className="w-4 h-4 text-yellow-400" /> : <Moon className="w-4 h-4 text-blue-500" />}
        </button>

        {/* Notifications */}
        <div ref={notifsRef} className="relative">
          <button onClick={() => { setShowNotifs(p => !p); setShowProfile(false); }}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer border-none relative ${c.btn}`}>
            <Bell className="w-4 h-4" />
            {totalCount > 0 && (
              <span className={`absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full ${c.badge} text-white text-[9px] font-bold flex items-center justify-center`}>
                {totalCount > 9 ? "9+" : totalCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className={`absolute right-0 top-10 w-96 rounded-2xl border shadow-2xl overflow-hidden ${c.panel}`}>
              {/* Header */}
              <div className={`flex items-center justify-between px-4 py-3 border-b ${c.panelHead}`}>
                <div className="flex items-center gap-2">
                  <Bell className={`w-4 h-4 ${urgentCount > 0 ? "text-red-400" : "text-blue-400"}`} />
                  <span className={`text-sm font-semibold ${c.itemText}`}>Notifications</span>
                  {totalCount > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${urgentCount > 0 ? "bg-red-500/15 text-red-400" : "bg-blue-500/15 text-blue-400"}`}>
                      {totalCount}
                    </span>
                  )}
                </div>
                {totalCount > 0 && (
                  <button onClick={dismissAll} className={`text-[11px] cursor-pointer border-none bg-transparent ${c.itemSub} hover:text-blue-400 transition-colors`}>
                    Clear all
                  </button>
                )}
              </div>

              {/* Notification list */}
              <div className="max-h-96 overflow-y-auto">
                {activeNotifs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10">
                    <Check className={`w-8 h-8 mb-2 ${c.itemSub}`} />
                    <p className={`text-sm font-medium ${c.itemText}`}>All caught up!</p>
                    <p className={`text-xs mt-0.5 ${c.itemSub}`}>No new alerts right now.</p>
                  </div>
                ) : (
                  activeNotifs.map(n => {
                    const cfg = TYPE_CONFIG[n.type];
                    const Icon = cfg.icon;
                    return (
                      <div key={n.id} className={`flex items-start gap-3 px-4 py-3 border-b last:border-0 transition-colors cursor-pointer ${c.panelHead} ${c.item}`}
                        onClick={() => goToAction(n.action)}>
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${cfg.bg} border ${cfg.border}`}>
                          <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <p className={`text-xs font-semibold ${c.itemText}`}>{n.title}</p>
                            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
                          </div>
                          <p className={`text-[11px] leading-relaxed ${c.itemSub}`}>{n.message}</p>
                          <div className={`flex items-center gap-0.5 mt-1 text-[10px] font-medium ${cfg.color}`}>
                            <span>View</span>
                            <ChevronRight className="w-3 h-3" />
                          </div>
                        </div>
                        <button
                          onClick={e => { e.stopPropagation(); dismiss(n.id); }}
                          className={`cursor-pointer border-none bg-transparent p-0.5 opacity-40 hover:opacity-100 transition-opacity ${c.itemSub}`}>
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              {totalCount > 0 && (
                <div className={`px-4 py-2.5 border-t ${c.panelHead}`}>
                  <p className={`text-[10px] ${c.itemSub} text-center`}>
                    Notifications refresh every minute. Click any to navigate.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Divider */}
        <div className={`w-px h-5 mx-1 ${c.separator}`} />

        {/* Profile */}
        <div ref={profileRef} className="relative">
          <button onClick={() => { setShowProfile(p => !p); setShowNotifs(false); }}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl cursor-pointer border-none bg-transparent transition-all hover:opacity-80">
            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-orange-400 to-pink-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {initials}
            </div>
            <div className="hidden sm:block text-left">
              <p className={`text-xs font-semibold leading-tight ${c.title}`}>{userName || "User"}</p>
              {userEmail && <p className={`text-[10px] leading-tight ${c.sub} max-w-[120px] truncate`}>{userEmail}</p>}
            </div>
          </button>

          {showProfile && (
            <div className={`absolute right-0 top-11 w-56 rounded-2xl border shadow-2xl overflow-hidden ${c.panel}`}>
              {/* Profile header */}
              <div className={`px-4 py-3 border-b ${c.panelHead}`}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-orange-400 to-pink-500 flex items-center justify-center text-white text-sm font-bold">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold truncate ${c.itemText}`}>{userName || "User"}</p>
                    <p className={`text-[11px] truncate ${c.itemSub}`}>{userEmail || "Premium Plan"}</p>
                  </div>
                </div>
              </div>

              {/* Menu items */}
              <div className="py-1">
                <button onClick={() => { navigate("/settings"); setShowProfile(false); }}
                  className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-all cursor-pointer border-none bg-transparent text-left ${c.menuItem}`}>
                  <Settings className="w-3.5 h-3.5" /> Account Settings
                </button>
                <button onClick={onThemeToggle}
                  className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-all cursor-pointer border-none bg-transparent text-left ${c.menuItem}`}>
                  {isDark ? <Sun className="w-3.5 h-3.5 text-yellow-400" /> : <Moon className="w-3.5 h-3.5 text-blue-400" />}
                  {isDark ? "Light Mode" : "Dark Mode"}
                </button>
              </div>

              <div className={`border-t ${c.divider}`} />

              <div className="py-1">
                <button onClick={() => { onLogout(); setShowProfile(false); }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-all cursor-pointer border-none bg-transparent text-left">
                  <LogOut className="w-3.5 h-3.5" /> Log Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
