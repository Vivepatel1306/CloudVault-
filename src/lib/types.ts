export type AppSection = "My Drive" | "Shared with me" | "Recent" | "Starred" | "Trash" | "Storage" | "Settings";
export type FileKind = "folder" | "pdf" | "doc" | "sheet" | "image" | "video" | "zip" | "text";
export type Permission = "Viewer" | "Editor";

export interface User {
  id: string;
  name: string;
  email: string;
  initials: string;
  color: string;
}

interface DriveItemBase {
  id: string;
  name: string;
  size: number;
  modifiedAt: string;
  owner: string;
  parentId: string | null;
  starred: boolean;
  trashed: boolean;
  shared: boolean;
  sharedBy?: string;
  color?: string;
  description?: string;
}

export interface File extends DriveItemBase {
  kind: Exclude<FileKind, "folder">;
}

export interface Folder extends DriveItemBase {
  kind: "folder";
  size: 0;
}

export type DriveItem = File | Folder;

export interface FileShare {
  id?: string;
  fileId: string;
  email: string;
  name: string;
  permission: Permission;
  initials: string;
  color: string;
}

export interface StorageUsage {
  totalBytes: number;
  usedBytes: number;
  byKind: Record<FileKind, number>;
}

export interface UploadTask {
  id: string;
  name: string;
  size: number;
  progress: number;
  status: "uploading" | "complete" | "error";
}
