import { FileKind, type DriveEntry } from "@prisma/client";

type UiFileKind = "folder" | "pdf" | "doc" | "sheet" | "image" | "video" | "zip" | "text";

export interface ApiDriveItem {
  id: string;
  name: string;
  kind: UiFileKind;
  size: number;
  modifiedAt: string;
  owner: string;
  parentId: string | null;
  starred: boolean;
  trashed: boolean;
  shared: boolean;
  description?: string;
}

export function toDriveItem(
  entry: DriveEntry & {
    shares?: { email: string }[];
    shareLinks?: { expiresAt: Date | null }[];
    owner?: { name: string };
  },
): ApiDriveItem {
  let kind: UiFileKind;
  switch (entry.kind) {
    case FileKind.FOLDER: kind = "folder"; break;
    case FileKind.PDF: kind = "pdf"; break;
    case FileKind.DOC: kind = "doc"; break;
    case FileKind.SHEET: kind = "sheet"; break;
    case FileKind.IMAGE: kind = "image"; break;
    case FileKind.VIDEO: kind = "video"; break;
    case FileKind.ZIP: kind = "zip"; break;
    case FileKind.TEXT: kind = "text"; break;
    default: throw new Error(`Unsupported database file kind: ${entry.kind}`);
  }
  return {
    id: entry.id,
    name: entry.name,
    kind,
    size: Number(entry.size),
    modifiedAt: entry.updatedAt.toISOString().slice(0, 10),
    owner: entry.owner?.name ?? entry.ownerId,
    parentId: entry.parentId,
    starred: entry.isStarred,
    trashed: entry.trashedAt !== null,
    shared: Boolean(
      entry.shares?.length
      || entry.shareLinks?.some((link) => !link.expiresAt || link.expiresAt > new Date()),
    ),
    description: entry.description ?? undefined,
  };
}
