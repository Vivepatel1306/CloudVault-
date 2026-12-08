"use client";

import {
  Cloud, HardDrive, Clock3, Star, Trash2, UsersRound, Settings2,
  ChevronDown, X, LayoutGrid,
} from "lucide-react";
import type { AppSection } from "@/lib/types";
import type { User } from "@/lib/types";
import { formatBytes } from "@/lib/format";

const primary: { name: AppSection; icon: typeof HardDrive }[] = [
  { name: "My Drive", icon: HardDrive },
  { name: "Shared with me", icon: UsersRound },
  { name: "Recent", icon: Clock3 },
  { name: "Starred", icon: Star },
  { name: "Trash", icon: Trash2 },
];

export function AppSidebar({
  section, user, backendConnected, onNavigate, usedPercent, usedBytes, totalBytes, onUpgrade, mobileOpen, onClose,
}: {
  section: AppSection;
  user: User;
  backendConnected: boolean;
  onNavigate: (section: AppSection) => void;
  usedPercent: number;
  usedBytes: number;
  totalBytes: number;
  onUpgrade: () => void;
  mobileOpen: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {mobileOpen && <button aria-label="Close navigation" onClick={onClose} className="fixed inset-0 z-30 bg-black/30 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r line surface px-4 transition-transform duration-200 lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-[76px] items-center justify-between px-2">
          <button onClick={() => onNavigate("My Drive")} className="flex items-center gap-2.5 text-left" aria-label="CloudVault home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#625bf6] text-white shadow-sm"><Cloud size={21} strokeWidth={2.2} /></span>
            <span className="text-[17px] font-semibold tracking-[-.4px] ink">CloudVault</span>
          </button>
          <button onClick={onClose} className="rounded-lg p-2 muted hover:soft lg:hidden" aria-label="Close menu"><X size={18} /></button>
        </div>

        <nav aria-label="Main navigation" className="mt-4 space-y-1">
          {primary.map(({ name, icon: Icon }) => {
            const active = section === name;
            return (
              <button key={name} onClick={() => { onNavigate(name); onClose(); }} className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[13px] font-medium transition-colors ${active ? "bg-[#f0efff] text-[#554de5] dark:bg-[#302d4e] dark:text-[#aaa5ff]" : "muted hover:soft"}`}>
                <Icon size={17} strokeWidth={active ? 2 : 1.8} />{name}
                {name === "Shared with me" && !backendConnected && <span className="ml-auto rounded-full bg-[#f0efff] px-2 py-0.5 text-[10px] font-semibold text-[#625bf6] dark:bg-[#302d4e]">4</span>}
              </button>
            );
          })}
          <div className="my-4 border-t line" />
          <button onClick={() => { onNavigate("Storage"); onClose(); }} className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[13px] font-medium ${section === "Storage" ? "bg-[#f0efff] text-[#554de5] dark:bg-[#302d4e] dark:text-[#aaa5ff]" : "muted hover:soft"}`}>
            <LayoutGrid size={17} /> Storage
          </button>
          <button onClick={() => { onNavigate("Settings"); onClose(); }} className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[13px] font-medium ${section === "Settings" ? "bg-[#f0efff] text-[#554de5] dark:bg-[#302d4e] dark:text-[#aaa5ff]" : "muted hover:soft"}`}>
            <Settings2 size={17} /> Settings
          </button>
        </nav>

        <div className="mt-auto">
          <div className="mb-5 rounded-xl border line p-3.5">
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <span className="font-medium ink">Storage</span>
              <span className="muted">{usedPercent}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full soft"><div className="h-full rounded-full bg-[#625bf6]" style={{ width: `${usedPercent}%` }} /></div>
            <div className="mt-2 text-[10px] muted">{formatBytes(usedBytes)} of {formatBytes(totalBytes)} used</div>
            <button onClick={onUpgrade} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border line py-2 text-[11px] font-semibold ink hover:soft">Upgrade plan <ChevronDown size={13} className="-rotate-90" /></button>
          </div>
          <button onClick={() => onNavigate("Settings")} className="mb-3 flex w-full items-center gap-2.5 rounded-lg p-2 text-left hover:soft">
            <span className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold text-[#6744a4]" style={{ background: user.color }}>{user.initials}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-[12px] font-semibold ink">{user.name}</span><span className="block truncate text-[10px] muted">Personal workspace</span></span>
            <ChevronDown size={15} className="muted" />
          </button>
        </div>
      </aside>
    </>
  );
}
