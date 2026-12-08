"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownUp, Check, Clock3, Grid2X2, List, MoreHorizontal, Share2, Star, UsersRound } from "lucide-react";
import type { DriveItem } from "@/lib/types";
import { formatBytes, formatDate } from "@/lib/format";
import { FileIcon } from "./file-icon";

export type ItemAction = "rename" | "move" | "download" | "copy" | "star" | "share" | "details" | "delete" | "restore" | "permanent";

export function FileExplorer({
  items, selectedIds, onSelect, onOpen, onAction, view, onViewChange, sort, sortDirection, onSortChange, onSortDirectionChange, section, ownerName, ownerInitials,
}: {
  items: DriveItem[];
  selectedIds: string[];
  onSelect: (id: string, multi: boolean) => void;
  onOpen: (item: DriveItem) => void;
  onAction: (action: ItemAction, item: DriveItem) => void;
  view: "grid" | "list";
  onViewChange: (view: "grid" | "list") => void;
  sort: "name" | "modifiedAt" | "size";
  sortDirection: "asc" | "desc";
  onSortChange: (sort: "name" | "modifiedAt" | "size") => void;
  onSortDirectionChange: () => void;
  section: string;
  ownerName: string;
  ownerInitials: string;
}) {
  const [menuId, setMenuId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const ordered = [...items].sort((a, b) => {
    let order = 0;
    if (sort === "size") order = a.size - b.size;
    else if (sort === "modifiedAt") order = a.modifiedAt.localeCompare(b.modifiedAt);
    else {
      if (a.kind === "folder" && b.kind !== "folder") return -1;
      if (a.kind !== "folder" && b.kind === "folder") return 1;
      order = a.name.localeCompare(b.name);
    }
    return order * (sortDirection === "asc" ? 1 : -1);
  });

  useEffect(() => {
    if (!menuId) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuId(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuId(null);
    };
    const closeOnPageScroll = (event: Event) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuId(null);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("scroll", closeOnPageScroll, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("scroll", closeOnPageScroll, true);
    };
  }, [menuId]);

  const toggleMenu = (event: React.MouseEvent<HTMLButtonElement>, id: string) => {
    event.stopPropagation();
    if (menuId === id) {
      setMenuId(null);
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const menuWidth = 176;
    const menuHeight = 360;
    const openAbove = window.innerHeight - bounds.bottom < menuHeight && bounds.top > menuHeight;
    setMenuPosition({
      top: openAbove
        ? Math.max(8, bounds.top - menuHeight)
        : Math.min(bounds.bottom + 4, Math.max(8, window.innerHeight - menuHeight - 8)),
      left: Math.max(8, Math.min(bounds.right - menuWidth, window.innerWidth - menuWidth - 8)),
    });
    setMenuId(id);
  };

  const menu = (item: DriveItem) => (
    <div
      ref={menuRef}
      role="menu"
      className="fixed z-[80] max-h-[calc(100vh-16px)] w-44 overflow-y-auto rounded-lg border line surface p-1.5 shadow-xl"
      style={menuPosition ? { top: menuPosition.top, left: menuPosition.left } : undefined}
      onClick={(event) => event.stopPropagation()}
    >
      {item.trashed ? <>
        <MenuButton label="Restore" onClick={() => { setMenuId(null); onAction("restore", item); }} />
        <MenuButton label="Delete permanently" danger onClick={() => { setMenuId(null); onAction("permanent", item); }} />
      </> : <>
        <MenuButton label="Open" onClick={() => { setMenuId(null); onOpen(item); }} />
        <MenuButton label="Share" icon={<Share2 size={14} />} onClick={() => { setMenuId(null); onAction("share", item); }} />
        <MenuButton label={item.starred ? "Remove from starred" : "Add to starred"} icon={<Star size={14} />} onClick={() => { setMenuId(null); onAction("star", item); }} />
        <div className="my-1 border-t line" />
        <MenuButton label="Rename" onClick={() => { setMenuId(null); onAction("rename", item); }} />
        <MenuButton label="Make a copy" onClick={() => { setMenuId(null); onAction("copy", item); }} />
        <MenuButton label="Move to" onClick={() => { setMenuId(null); onAction("move", item); }} />
        <MenuButton label="Download" onClick={() => { setMenuId(null); onAction("download", item); }} />
        <MenuButton label="File details" onClick={() => { setMenuId(null); onAction("details", item); }} />
        <div className="my-1 border-t line" />
        <MenuButton label="Move to trash" danger onClick={() => { setMenuId(null); onAction("delete", item); }} />
      </>}
    </div>
  );
  const activeMenuItem = ordered.find((item) => item.id === menuId);

  return (
    <div className="min-w-0">
      {section === "My Drive" && <div className="mb-5">
        <div className="mb-3 flex items-center justify-between">
          <div><h2 className="text-[14px] font-semibold ink">Quick access</h2><p className="mt-1 text-[11px] muted">Your most important folders, close at hand.</p></div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.filter((item) => item.kind === "folder" && !item.trashed).slice(0, 3).map((folder) => (
            <div key={folder.id} className={`group relative min-w-0 rounded-xl border line surface shadow-panel transition hover:border-[#d3d0ff] hover:shadow-md ${selectedIds.includes(folder.id) ? "ring-2 ring-[#625bf6]/30" : ""}`}>
              <button type="button" onDoubleClick={() => onOpen(folder)} onClick={(event) => onSelect(folder.id, event.metaKey || event.ctrlKey)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); onOpen(folder); } }} aria-pressed={selectedIds.includes(folder.id)} className="flex min-h-[72px] w-full min-w-0 items-center gap-3 rounded-xl p-3.5 pr-11 text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `${folder.color ?? "#e6e4ff"}99` }}><FileIcon kind="folder" size={20} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[12px] font-semibold ink">{folder.name}</span><span className="mt-1 block text-[10px] muted">Modified {formatDate(folder.modifiedAt)}</span></span>
              </button>
              <button type="button" onClick={() => onAction("share", folder)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 muted opacity-0 transition hover:soft group-hover:opacity-100 focus:opacity-100" aria-label={`Share ${folder.name}`}><Share2 size={15} /></button>
            </div>
          ))}
        </div>
      </div>}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="text-[14px] font-semibold ink">{section === "My Drive" ? "All files" : section}</h2><p className="mt-1 text-[11px] muted">{items.length} {items.length === 1 ? "item" : "items"}</p></div>
        <div className="flex items-center gap-2">
          <label className="flex h-8 items-center gap-1.5 rounded-lg border line surface px-2.5 text-[11px] muted">
            <span className="hidden sm:inline">Sort:</span>
            <select aria-label="Sort files" value={sort} onChange={(event) => onSortChange(event.target.value as typeof sort)} className="max-w-[95px] bg-transparent text-[11px] font-medium ink outline-none">
              <option value="name">Name</option><option value="modifiedAt">Last modified</option><option value="size">File size</option>
            </select>
          </label>
          <button aria-label={`Sort ${sortDirection === "asc" ? "descending" : "ascending"}`} title={`Currently ${sortDirection === "asc" ? "ascending" : "descending"}`} onClick={onSortDirectionChange} className="h-8 rounded-lg border line surface px-2.5 muted hover:soft"><ArrowDownUp size={14} className={sortDirection === "asc" ? "rotate-180" : ""} /></button>
          <div className="flex rounded-lg border line surface p-0.5">
            <button aria-label="Grid view" onClick={() => onViewChange("grid")} className={`rounded-md p-1.5 ${view === "grid" ? "bg-[#f0efff] text-[#625bf6] dark:bg-[#302d4e]" : "muted"}`}><Grid2X2 size={15} /></button>
            <button aria-label="List view" onClick={() => onViewChange("list")} className={`rounded-md p-1.5 ${view === "list" ? "bg-[#f0efff] text-[#625bf6] dark:bg-[#302d4e]" : "muted"}`}><List size={15} /></button>
          </div>
        </div>
      </div>

      {items.length === 0 ? <div className="flex min-h-[245px] flex-col items-center justify-center rounded-xl border border-dashed line surface px-4 text-center">
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full soft"><FileIcon kind="folder" size={20} /></span>
        <h3 className="text-[13px] font-semibold ink">Nothing here yet</h3><p className="mt-1 max-w-[260px] text-[11px] leading-5 muted">Try another search or add files to this space.</p>
      </div> : view === "grid" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((item) => <div key={item.id} onClick={(event) => onSelect(item.id, event.metaKey || event.ctrlKey || event.shiftKey)} onDoubleClick={() => onOpen(item)} className={`group relative min-w-0 cursor-pointer rounded-xl border line surface p-3.5 shadow-panel transition hover:shadow-md ${selectedIds.includes(item.id) ? "border-[#aaa5ff] ring-2 ring-[#625bf6]/20" : ""}`}>
            <div className="flex items-start gap-2">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.kind === "folder" ? "bg-[#f0efff] dark:bg-[#302d4e]" : "soft"}`}><FileIcon kind={item.kind} size={19} /></div>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="truncate text-[12px] font-semibold ink" title={item.name}>{item.name}</p>
                <p className="mt-1 text-[10px] muted">{item.kind === "folder" ? "Folder" : `${item.kind.toUpperCase()} · ${formatBytes(item.size)}`}</p>
              </div>
              <div className="relative">
                <button aria-label={`More actions for ${item.name}`} aria-haspopup="menu" aria-expanded={menuId === item.id} onClick={(event) => toggleMenu(event, item.id)} className="rounded-md p-1 muted hover:soft"><MoreHorizontal size={17} /></button>
              </div>
            </div>
            {item.kind === "image" && <div className="mt-3 flex h-[82px] items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-[#eff2ff] to-[#f8e9f1] dark:from-[#282a3a] dark:to-[#342736]"><FileIcon kind="image" size={27} /></div>}
            <div className="mt-3 flex items-center justify-between border-t line pt-2.5">
              <span className="flex items-center gap-1 text-[10px] muted"><Clock3 size={12} />{formatDate(item.modifiedAt)}</span>
              <span className="flex items-center gap-1.5">
                {item.shared && <UsersRound size={13} className="muted" aria-label="Shared" />}
                {item.starred && <Star size={13} className="fill-[#f3b84b] text-[#f3b84b]" aria-label="Starred" />}
                <span className="flex h-5 w-5 items-center justify-center rounded-full text-[8px] font-semibold text-[#6744a4]" style={{ background: "#e8d8ff" }}>{item.owner === ownerName ? ownerInitials : item.owner.split(/\s+/).map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase()}</span>
              </span>
            </div>
          </div>)}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border line surface shadow-panel">
          <table className="w-full min-w-[690px] border-collapse text-left">
            <thead><tr className="border-b line text-[10px] font-medium uppercase tracking-wide muted"><th className="w-10 px-4 py-3"><span className="sr-only">Select</span></th><th className="px-2 py-3">Name</th><th className="px-3 py-3">Owner</th><th className="px-3 py-3">Last modified</th><th className="px-3 py-3">File size</th><th className="px-3 py-3">Sharing</th><th className="w-10 px-3 py-3"></th></tr></thead>
            <tbody>{ordered.map((item) => <tr key={item.id} onClick={(event) => onSelect(item.id, event.metaKey || event.ctrlKey || event.shiftKey)} onDoubleClick={() => onOpen(item)} className={`group cursor-pointer border-b line text-[11px] last:border-0 hover:soft ${selectedIds.includes(item.id) ? "bg-[#f7f6ff] dark:bg-[#242335]" : ""}`}>
              <td className="px-4 py-3"><span className={`flex h-4 w-4 items-center justify-center rounded border ${selectedIds.includes(item.id) ? "border-[#625bf6] bg-[#625bf6] text-white" : "line bg-transparent"}`}>{selectedIds.includes(item.id) && <Check size={11} />}</span></td>
              <td className="px-2 py-3"><span className="flex min-w-0 items-center gap-2.5"><FileIcon kind={item.kind} size={18} /><span className="truncate font-medium ink">{item.name}</span>{item.starred && <Star size={12} className="shrink-0 fill-[#f3b84b] text-[#f3b84b]" />}</span></td>
              <td className="px-3 py-3"><span className="flex items-center gap-2 muted"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e8d8ff] text-[8px] font-semibold text-[#6744a4]">{item.owner === ownerName ? ownerInitials : item.owner.split(/\s+/).map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase()}</span>{item.owner === ownerName ? "You" : item.owner}</span></td>
              <td className="px-3 py-3 muted">{formatDate(item.modifiedAt)}</td><td className="px-3 py-3 muted">{item.kind === "folder" ? "—" : formatBytes(item.size)}</td>
              <td className="px-3 py-3">{item.shared ? <span className="flex items-center gap-1 text-[#625bf6]"><UsersRound size={13} /> Shared</span> : <span className="muted">Private</span>}</td>
              <td className="px-3 py-2"><button aria-label={`More actions for ${item.name}`} aria-haspopup="menu" aria-expanded={menuId === item.id} onClick={(event) => toggleMenu(event, item.id)} className="rounded-md p-1.5 muted hover:soft"><MoreHorizontal size={16} /></button></td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
      {activeMenuItem && menuPosition && typeof document !== "undefined"
        ? createPortal(menu(activeMenuItem), document.body)
        : null}
    </div>
  );
}

function MenuButton({ label, onClick, icon, danger }: { label: string; onClick: () => void; icon?: React.ReactNode; danger?: boolean }) {
  return <button onClick={(event) => { event.stopPropagation(); onClick(); }} className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[11px] ${danger ? "text-[#d84a4a] hover:bg-[#fff1f1] dark:hover:bg-[#3b2528]" : "ink hover:soft"}`}>{icon}<span>{label}</span></button>;
}
