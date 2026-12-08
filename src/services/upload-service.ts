import type { DriveItem } from "@/lib/types";

export const uploadService = {
  toDriveItem(file: Pick<File, "name" | "size" | "type">, parentId: string | null = null): DriveItem {
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const kind = extension === "pdf" ? "pdf"
      : ["doc", "docx"].includes(extension) ? "doc"
      : ["xls", "xlsx", "csv"].includes(extension) ? "sheet"
      : ["png", "jpg", "jpeg", "gif"].includes(extension) ? "image"
      : ["mp4", "mov", "webm"].includes(extension) ? "video"
      : ["zip", "rar", "7z"].includes(extension) ? "zip" : "text";
    return {
      id: `upload-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      name: file.name, kind, size: file.size, modifiedAt: new Date().toISOString().slice(0, 10),
      owner: "Olivia Rhye", parentId, starred: false, trashed: false, shared: false,
    };
  },
};
