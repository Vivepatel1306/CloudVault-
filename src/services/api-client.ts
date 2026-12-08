import type { DriveItem, FileShare, Permission, StorageUsage, User } from "@/lib/types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "";

export const isBackendConfigured = Boolean(API_BASE_URL);

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

interface ApiUser {
  id: string;
  name: string;
  email: string;
}

interface AuthResponse {
  accessToken: string;
  user: ApiUser;
}

interface BackendShare {
  id: string;
  fileId: string;
  email: string;
  name?: string;
  permission: "VIEWER" | "EDITOR";
  initials?: string;
}

export interface ShareLink {
  id: string;
  expiresAt: string | null;
  createdAt: string;
  url?: string;
}

interface PresignedUpload {
  entryId: string;
  uploadUrl: string;
  method: "PUT";
  requiredHeaders: Record<string, string>;
}

export interface ApiStorageUsage extends StorageUsage {
  availableBytes: number;
}

export interface PublicShareItem {
  id: string;
  name: string;
  kind: string;
  size: number;
  owner: string;
  modifiedAt: string;
  expiresAt: string | null;
}

function mapUser(user: ApiUser): User {
  return {
    ...user,
    initials: user.name.split(/\s+/).map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase(),
    color: "#e8d8ff",
  };
}

function mapShare(share: BackendShare): FileShare {
  const name = share.name ?? share.email.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  return {
    id: share.id,
    fileId: share.fileId,
    email: share.email,
    name,
    permission: share.permission === "EDITOR" ? "Editor" : "Viewer",
    initials: share.initials ?? name.split(/\s+/).map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase(),
    color: "#e2d7ff",
  };
}

async function request<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  if (!API_BASE_URL) throw new Error("Set NEXT_PUBLIC_API_URL to connect CloudVault to the backend.");
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, cache: "no-store" });
  } catch {
    throw new Error(`Could not reach the CloudVault API at ${API_BASE_URL}. Check that the backend is running.`);
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const body = await response.json() as { message?: string | string[] };
      if (Array.isArray(body.message)) message = body.message.join(" ");
      else if (body.message) message = body.message;
    } catch {
      message = response.statusText || message;
    }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

function apiSection(section: string): string {
  if (section === "My Drive" || section === "Folder") return "my-drive";
  if (section === "Shared with me") return "shared-with-me";
  if (section === "Recent") return "recent";
  if (section === "Starred") return "starred";
  return "trash";
}

export const apiClient = {
  auth: {
    async login(email: string, password: string) {
      const result = await request<AuthResponse>("/auth/login", undefined, {
        method: "POST",
        body: jsonBody({ email, password }),
      });
      return { token: result.accessToken, user: mapUser(result.user) };
    },
    async register(name: string, email: string, password: string) {
      const result = await request<AuthResponse>("/auth/register", undefined, {
        method: "POST",
        body: jsonBody({ name, email, password }),
      });
      return { token: result.accessToken, user: mapUser(result.user) };
    },
    async me(token: string) {
      const result = await request<ApiUser & { createdAt: string }>("/auth/me", token);
      return mapUser(result);
    },
  },
  files: {
    listFolders(token: string) {
      return request<DriveItem[]>("/folders?all=true", token);
    },
    list(token: string, section: string, parentId: string | null, query: string, sort: string, order: string) {
      const params = new URLSearchParams({
        section: apiSection(section),
        sort: sort === "modifiedAt" ? "updatedAt" : sort,
        order,
      });
      if (section === "My Drive" || section === "Folder") {
        if (parentId) params.set("parentId", parentId);
      }
      if (query.trim()) params.set("q", query.trim());
      return request<DriveItem[]>(`/files?${params.toString()}`, token);
    },
    rename(token: string, item: DriveItem, name: string) {
      const path = item.kind === "folder" ? `/folders/${item.id}` : `/files/${item.id}`;
      return request<DriveItem>(path, token, {
        method: "PATCH",
        body: jsonBody({ name }),
      });
    },
    move(token: string, item: DriveItem, parentId: string | null) {
      return request<DriveItem>(`/files/${item.id}/move`, token, {
        method: "POST",
        body: jsonBody({ parentId }),
      });
    },
    star(token: string, item: DriveItem, starred: boolean) {
      return request<DriveItem>(`/files/${item.id}/star`, token, {
        method: "POST",
        body: jsonBody({ starred }),
      });
    },
    copy(token: string, item: DriveItem) {
      return request<DriveItem>(`/uploads/${item.id}/copy`, token, { method: "POST" });
    },
    trash(token: string, item: DriveItem) {
      return request<DriveItem>(`/files/${item.id}`, token, { method: "DELETE" });
    },
    restore(token: string, item: DriveItem) {
      return request<DriveItem>(`/files/${item.id}/restore`, token, { method: "POST" });
    },
    permanentlyDelete(token: string, item: DriveItem) {
      return request<{ deleted: boolean }>(`/files/${item.id}/permanent`, token, { method: "DELETE" });
    },
    async emptyTrash(token: string) {
      return request<{ deletedCount: number }>("/files/trash", token, { method: "DELETE" });
    },
    async download(token: string, item: DriveItem) {
      const result = await request<{ downloadUrl: string }>(`/uploads/${item.id}/download`, token);
      window.location.assign(result.downloadUrl);
    },
    getPreviewUrl(token: string, item: DriveItem) {
      return request<{ previewUrl: string }>(`/uploads/${item.id}/preview`, token);
    },
    getPublicShare(token: string) {
      return request<PublicShareItem>(`/public/shares/${encodeURIComponent(token)}`);
    },
    async downloadPublicShare(token: string) {
      const result = await request<{ downloadUrl: string }>(`/public/shares/${encodeURIComponent(token)}/download`);
      window.location.assign(result.downloadUrl);
    },
    async listShares(token: string, item: DriveItem) {
      const result = await request<BackendShare[]>(`/files/${item.id}/shares`, token);
      return result.map(mapShare);
    },
    addShare(token: string, item: DriveItem, email: string, permission: Permission) {
      return request<BackendShare>(`/files/${item.id}/shares`, token, {
        method: "POST",
        body: jsonBody({ email, permission: permission.toUpperCase() }),
      }).then(mapShare);
    },
    updateShare(token: string, item: DriveItem, share: FileShare, permission: Permission) {
      if (!share.id) throw new Error("This collaborator cannot be updated because its share ID is missing.");
      return request<BackendShare>(`/files/${item.id}/shares/${share.id}`, token, {
        method: "PATCH",
        body: jsonBody({ permission: permission.toUpperCase() }),
      }).then(mapShare);
    },
    listShareLinks(token: string, item: DriveItem) {
      return request<ShareLink[]>(`/files/${item.id}/shares/links`, token);
    },
    createShareLink(token: string, item: DriveItem, expiresAt?: string) {
      return request<ShareLink>(`/files/${item.id}/shares/links`, token, {
        method: "POST",
        body: jsonBody(expiresAt ? { expiresAt } : {}),
      });
    },
    revokeShareLink(token: string, item: DriveItem, linkId: string) {
      return request<{ revoked: boolean }>(`/files/${item.id}/shares/links/${linkId}`, token, { method: "DELETE" });
    },
    async getStorage(token: string) {
      return request<ApiStorageUsage>("/storage", token);
    },
    async upload(
      token: string,
      file: File,
      parentId: string | null,
      onProgress: (progress: number) => void,
    ) {
      const upload = await request<PresignedUpload>("/uploads/presign", token, {
        method: "POST",
        body: jsonBody({
          name: file.name,
          size: file.size,
          mimeType: file.type || undefined,
          parentId,
        }),
      });
      await putFile(upload, file, onProgress);
      return request<DriveItem>(`/uploads/${upload.entryId}/complete`, token, { method: "POST" });
    },
  },
};

function putFile(
  upload: PresignedUpload,
  file: File,
  onProgress: (progress: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(upload.method, upload.uploadUrl);
    Object.entries(upload.requiredHeaders).forEach(([name, value]) => request.setRequestHeader(name, value));
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error(`Cloud storage rejected the upload (${request.status}). Check the S3 bucket CORS configuration.`));
    };
    request.onerror = () => reject(new Error("Could not upload this file to cloud storage."));
    request.onabort = () => reject(new Error("The upload was cancelled."));
    request.send(file);
  });
}
