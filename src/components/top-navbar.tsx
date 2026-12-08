"use client";

import { useState } from "react";
import { Search, Upload, Bell, Sun, Moon, Menu, X, Check } from "lucide-react";
import type { User } from "@/lib/types";

export function TopNavbar({
  user, backendConnected, onLogout, onSettings, onHelp, query, onQueryChange, onUpload, dark, onToggleTheme, onMenu,
}: {
  user: User;
  backendConnected: boolean;
  onLogout?: () => void;
  onSettings: () => void;
  onHelp: () => void;
  query: string;
  onQueryChange: (value: string) => void;
  onUpload: () => void;
  dark: boolean;
  onToggleTheme: () => void;
  onMenu: () => void;
}) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  return (
    <header className="sticky top-0 z-20 flex h-[68px] items-center gap-3 border-b line surface px-4 sm:px-7">
      <button onClick={onMenu} aria-label="Open navigation" className="rounded-lg p-2 muted hover:soft lg:hidden"><Menu size={19} /></button>
      <label className="flex h-10 w-full max-w-[500px] items-center gap-2.5 rounded-lg border line soft px-3.5 focus-within:border-[#aaa5ff] focus-within:ring-2 focus-within:ring-[#625bf6]/10">
        <Search size={17} className="muted shrink-0" />
        <input aria-label="Search files" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Search files and folders..." className="w-full bg-transparent text-[13px] outline-none placeholder:text-[#98a2b3] ink" />
        {query && <button aria-label="Clear search" onClick={() => onQueryChange("")} className="muted hover:ink"><X size={15} /></button>}
        <kbd className="hidden shrink-0 rounded border line px-1.5 py-0.5 text-[10px] muted md:block">⌘ K</kbd>
      </label>
      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <button onClick={onUpload} className="flex h-9 items-center gap-1.5 rounded-lg bg-[#625bf6] px-3 text-[12px] font-semibold text-white hover:bg-[#554de5]"><Upload size={15} /><span className="hidden sm:inline">Upload</span></button>
        <div className="relative">
          <button onClick={() => { setNotificationsOpen(!notificationsOpen); setProfileOpen(false); }} aria-label="Notifications" className="relative rounded-lg p-2 muted hover:soft"><Bell size={18} />{!backendConnected && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#625bf6]" />}</button>
          {notificationsOpen && <div className="absolute right-0 top-11 z-50 w-[290px] rounded-xl border line surface p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between"><strong className="text-[13px] ink">Notifications</strong><span className="text-[10px] muted">{backendConnected ? "Account" : "Demo"}</span></div>
            {backendConnected ? <p className="rounded-lg soft px-3 py-4 text-center text-[10px] leading-5 muted">Notifications are not available in the account API yet.</p> : <><div className="flex gap-2.5 rounded-lg p-2 soft"><span className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#e8e5ff] text-[#625bf6]"><Check size={14} /></span><span className="text-[11px] leading-5 ink"><b>Sarah Chen</b> shared a file with you<span className="block muted">Q4 product roadmap.pdf</span></span></div><p className="mt-3 text-center text-[10px] muted">You’re all caught up</p></>}
          </div>}
        </div>
        <button onClick={onToggleTheme} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} className="rounded-lg p-2 muted hover:soft">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        <div className="relative">
          <button onClick={() => { setProfileOpen(!profileOpen); setNotificationsOpen(false); }} aria-label="Open profile menu" className="ml-1 flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold text-[#6744a4] ring-2 ring-transparent hover:ring-[#d7d4ff]" style={{ background: user.color }}>{user.initials}</button>
          {profileOpen && <div className="absolute right-0 top-11 z-50 w-[210px] rounded-xl border line surface p-2 shadow-xl">
            <div className="border-b line px-2 py-2"><p className="text-[12px] font-semibold ink">{user.name}</p><p className="mt-0.5 truncate text-[10px] muted">{user.email}</p></div>
            <button onClick={() => { setProfileOpen(false); onSettings(); }} className="mt-1 flex w-full items-center rounded-md px-2 py-2 text-left text-[11px] ink hover:soft">Account settings</button>
            <button onClick={() => { setProfileOpen(false); onHelp(); }} className="flex w-full items-center rounded-md px-2 py-2 text-left text-[11px] ink hover:soft">Help & support</button>
            {onLogout && <button onClick={() => { setProfileOpen(false); onLogout(); }} className="mt-1 flex w-full items-center rounded-md border-t line px-2 py-2 text-left text-[11px] text-[#d84a4a] hover:soft">Sign out</button>}
          </div>}
        </div>
      </div>
    </header>
  );
}
