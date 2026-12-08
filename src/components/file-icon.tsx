import {
  Archive, FileText, FileVideo, FileSpreadsheet, FileImage, FolderClosed,
} from "lucide-react";
import type { FileKind } from "@/lib/types";

const iconByKind = {
  folder: FolderClosed,
  pdf: FileText,
  doc: FileText,
  sheet: FileSpreadsheet,
  image: FileImage,
  video: FileVideo,
  zip: Archive,
  text: FileText,
};

const colorByKind: Record<FileKind, string> = {
  folder: "text-[#7770eb]",
  pdf: "text-[#e05a5a]",
  doc: "text-[#4d7fe7]",
  sheet: "text-[#35a879]",
  image: "text-[#c56ad6]",
  video: "text-[#de8a47]",
  zip: "text-[#72809b]",
  text: "text-[#708198]",
};

export function FileIcon({ kind, size = 20 }: { kind: FileKind; size?: number }) {
  const Icon = iconByKind[kind];
  return <Icon size={size} strokeWidth={1.8} className={colorByKind[kind]} aria-hidden="true" />;
}
