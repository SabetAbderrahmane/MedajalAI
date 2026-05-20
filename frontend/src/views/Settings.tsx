import React, { useState } from "react";
import { User, Mail, Lock, Sun, Moon, CheckCircle, AlertCircle, Loader2, Save } from "lucide-react";

interface SettingsProps {
  theme: "dark" | "light";
  onThemeToggle: () => void;
  onNameChange: (name: string) => void;
}

export default function Settings({ theme, onThemeToggle, onNameChange }: SettingsProps) {
  const [name, setName] = useState(localStorage.getItem("userName") || "");
  const [email, setEmail] = useState(localStorage.getItem("userEmail") || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [passMsg, setPassMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const token = localStorage.getItem("token") || "";

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileLoading(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      localStorage.setItem("userName", data.user.name);
      localStorage.setItem("userEmail", data.user.email);
      onNameChange(data.user.name);
      setProfileMsg({ type: "success", text: "Profile updated successfully!" });
    } catch (err: any) {
      setProfileMsg({ type: "error", text: err.message });
    } finally {
      setProfileLoading(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPassMsg({ type: "error", text: "Passwords do not match." });
      return;
    }
    setPassLoading(true);
    setPassMsg(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || data.error || "Failed to change password");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPassMsg({ type: "success", text: "Password changed successfully!" });
    } catch (err: any) {
      setPassMsg({ type: "error", text: err.message });
    } finally {
      setPassLoading(false);
    }
  }

  const card = theme === "dark"
    ? "bg-[#18181B] border border-[#27272A]"
    : "bg-white border border-gray-200 shadow-sm";

  const input = theme === "dark"
    ? "bg-[#09090B] border border-[#27272A] text-white placeholder-[#3F3F46] focus:border-blue-500"
    : "bg-gray-50 border border-gray-200 text-gray-900 placeholder-gray-400 focus:border-blue-500";

  const label = theme === "dark" ? "text-[#A1A1AA]" : "text-gray-500";
  const heading = theme === "dark" ? "text-[#FAFAFA]" : "text-gray-900";
  const sub = theme === "dark" ? "text-[#71717A]" : "text-gray-400";

  return (
    <div className={`flex-1 overflow-y-auto px-6 py-6 ${theme === 'dark' ? 'bg-[#09090B]' : 'bg-gray-50'}`}>
      <div className="space-y-5">
        <div>
          <h1 className={`text-2xl font-bold ${heading}`}>Settings</h1>
          <p className={`text-sm mt-1 ${sub}`}>Manage your account and preferences.</p>
        </div>

        {/* Theme Toggle */}
        <div className={`${card} rounded-2xl p-6`}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className={`text-sm font-semibold ${heading}`}>Appearance</h2>
              <p className={`text-xs mt-1 ${sub}`}>Switch between dark and light mode.</p>
            </div>
            <button
              onClick={onThemeToggle}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all border cursor-pointer
                ${theme === "dark"
                  ? "bg-[#27272A] border-[#3F3F46] text-white hover:bg-[#3F3F46]"
                  : "bg-gray-100 border-gray-200 text-gray-700 hover:bg-gray-200"}`}
            >
              {theme === "dark"
                ? <><Sun className="w-4 h-4 text-yellow-400" /> Light Mode</>
                : <><Moon className="w-4 h-4 text-blue-500" /> Dark Mode</>}
            </button>
          </div>
        </div>

        {/* Profile */}
        <div className={`${card} rounded-2xl p-6`}>
          <h2 className={`text-sm font-semibold mb-4 flex items-center gap-2 ${heading}`}>
            <User className="w-4 h-4 text-blue-400" /> Profile Information
          </h2>
          <form onSubmit={saveProfile} className="space-y-4">
            <div>
              <label className={`text-xs font-medium ${label} block mb-1.5`}>Full Name</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-lg text-sm focus:outline-none transition-all ${input}`}
                placeholder="Your name"
              />
            </div>
            <div>
              <label className={`text-xs font-medium ${label} block mb-1.5`}>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-lg text-sm focus:outline-none transition-all ${input}`}
                placeholder="your@email.com"
              />
            </div>
            {profileMsg && (
              <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${
                profileMsg.type === "success" ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"
              }`}>
                {profileMsg.type === "success" ? <CheckCircle className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                {profileMsg.text}
              </div>
            )}
            <button
              type="submit"
              disabled={profileLoading}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-all disabled:opacity-50 cursor-pointer border-none"
            >
              {profileLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Profile
            </button>
          </form>
        </div>

        {/* Password */}
        <div className={`${card} rounded-2xl p-6`}>
          <h2 className={`text-sm font-semibold mb-4 flex items-center gap-2 ${heading}`}>
            <Lock className="w-4 h-4 text-blue-400" /> Change Password
          </h2>
          <form onSubmit={savePassword} className="space-y-4">
            <div>
              <label className={`text-xs font-medium ${label} block mb-1.5`}>Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-lg text-sm focus:outline-none transition-all ${input}`}
                placeholder="••••••••"
              />
            </div>
            <div>
              <label className={`text-xs font-medium ${label} block mb-1.5`}>New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-lg text-sm focus:outline-none transition-all ${input}`}
                placeholder="••••••••"
              />
            </div>
            <div>
              <label className={`text-xs font-medium ${label} block mb-1.5`}>Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-lg text-sm focus:outline-none transition-all ${input}`}
                placeholder="••••••••"
              />
            </div>
            {passMsg && (
              <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${
                passMsg.type === "success" ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"
              }`}>
                {passMsg.type === "success" ? <CheckCircle className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                {passMsg.text}
              </div>
            )}
            <button
              type="submit"
              disabled={passLoading}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-all disabled:opacity-50 cursor-pointer border-none"
            >
              {passLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              Change Password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
