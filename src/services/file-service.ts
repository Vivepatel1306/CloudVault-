import type { DriveItem } from "@/lib/types";

export const fileService = {
  search(items: DriveItem[], query: string): DriveItem[] {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return items;
    return items.filter((item) => item.name.toLowerCase().includes(normalized) || item.kind.toLowerCase().includes(normalized));
  },
  rename(items: DriveItem[], id: string, name: string): DriveItem[] {
    return items.map((item) => item.id === id ? { ...item, name } : item);
  },
  move(items: DriveItem[], id: string, parentId: string | null): DriveItem[] {
    return items.map((item) => item.id === id ? { ...item, parentId, modifiedAt: new Date().toISOString().slice(0, 10) } : item);
  },
};
