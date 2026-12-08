import type { DriveItem, StorageUsage } from "@/lib/types";

export const storageService = {
  summarize(items: DriveItem[], totalBytes: number): StorageUsage {
    const byKind: StorageUsage["byKind"] = { folder: 0, pdf: 0, doc: 0, sheet: 0, image: 0, video: 0, zip: 0, text: 0 };
    items.filter((item) => !item.trashed && item.kind !== "folder").forEach((item) => { byKind[item.kind] += item.size; });
    const usedBytes = Object.values(byKind).reduce((sum, size) => sum + size, 0);
    return { totalBytes, usedBytes, byKind };
  },
};
