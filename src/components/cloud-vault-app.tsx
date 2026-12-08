"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell, Check, ChevronRight, CircleHelp, HardDrive, Info,
  LockKeyhole, Settings2, ShieldCheck, Trash2, Upload, UsersRound, X, Zap,
} from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { AuthScreen } from "@/components/auth-screen";
import { FileExplorer, type ItemAction } from "@/components/file-explorer";
import { FileIcon } from "@/components/file-icon";
import { TopNavbar } from "@/components/top-navbar";
import {
  ConfirmationDialog, FilePreviewDialog,
  MoveDialog, RenameDialog, ShareDialog, UploadDialog,
} from "@/components/modals";
import { currentUser, seedItems, seedShares } from "@/lib/mock-data";
import { formatBytes, formatDate } from "@/lib/format";
import type { AppSection, DriveItem, FileShare, UploadTask, User } from "@/lib/types";
import { ApiError, apiClient, isBackendConfigured, type ApiStorageUsage, type ShareLink } from "@/services/api-client";
import { fileService } from "@/services/file-service";
import { sharingService } from "@/services/sharing-service";
import { storageService } from "@/services/storage-service";
import { uploadService } from "@/services/upload-service";

const STORAGE_KEY = "cloudvault-demo-v1";
const UI_STORAGE_KEY = "cloudvault-ui-v1";
const ACCESS_TOKEN_KEY = "cloudvault-access-token";
const TOTAL_STORAGE = 15_000_000_000;

type ConfirmState = { title: string; message: string; label: string; item: DriveItem; action: "delete" | "permanent" | "empty" | "bulkDelete"; itemIds?: string[] };
type SettingsTab = "Profile" | "Account" | "Security" | "Notifications" | "Appearance";

export function CloudVaultApp() {
  const [items, setItems] = useState<DriveItem[]>(isBackendConfigured ? [] : seedItems);
  const [shares, setShares] = useState<FileShare[]>(isBackendConfigured ? [] : seedShares);
  const [user, setUser] = useState<User | null>(isBackendConfigured ? null : currentUser);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [section, setSection] = useState<AppSection>("My Drive");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [folderTrail, setFolderTrail] = useState<DriveItem[]>([]);
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [view, setView] = useState<"grid" | "list">("list");
  const [sort, setSort] = useState<"name" | "modifiedAt" | "size">("modifiedAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [dark, setDark] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [appReady, setAppReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [remoteStorage, setRemoteStorage] = useState<ApiStorageUsage | null>(null);
  const [authNotice, setAuthNotice] = useState("");
  const [toast, setToast] = useState("");
  const [uploadTasks, setUploadTasks] = useState<UploadTask[]>([]);
  const [dialog, setDialog] = useState<"upload" | null>(null);
  const [renameItem, setRenameItem] = useState<DriveItem | null>(null);
  const [moveItem, setMoveItem] = useState<DriveItem | null>(null);
  const [moveFolders, setMoveFolders] = useState<DriveItem[]>([]);
  const [shareItem, setShareItem] = useState<DriveItem | null>(null);
  const [shareLink, setShareLink] = useState<ShareLink | null>(null);
  const [previewItem, setPreviewItem] = useState<DriveItem | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [detailItem, setDetailItem] = useState<DriveItem | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmState | null>(null);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("Profile");
  const [preference, setPreference] = useState({ emailUpdates: true, sharedActivity: true, productTips: false, twoFactor: false });
  const uploadIntervals = useRef<ReturnType<typeof setInterval>[]>([]);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestId = useRef(0);
  const previewRequestId = useRef(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(UI_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { dark?: boolean; view?: "grid" | "list"; preference?: typeof preference };
        if (typeof parsed.dark === "boolean") setDark(parsed.dark);
        if (parsed.view === "grid" || parsed.view === "list") setView(parsed.view);
        if (parsed.preference) setPreference(parsed.preference);
      }
    } catch (error) {
      console.error("Could not load CloudVault display preferences.", error);
      setToast("Saved display preferences could not be loaded.");
    }

    if (isBackendConfigured) {
      let storedToken: string | null = null;
      try {
        storedToken = sessionStorage.getItem(ACCESS_TOKEN_KEY);
      } catch (error) {
        console.error("Could not read the CloudVault sign-in session.", error);
        setAuthNotice("Browser session storage is unavailable. Enable it to sign in.");
      }
      if (!storedToken) {
        setLoaded(true);
        setAppReady(true);
        return;
      }
      setDataLoading(true);
      void apiClient.auth.me(storedToken).then((profile) => {
        setAuthToken(storedToken);
        setUser(profile);
      }).catch((error: unknown) => {
        if (error instanceof Error) setAuthNotice(error.message);
        if (error instanceof ApiError && error.status === 401) {
          try {
            sessionStorage.removeItem(ACCESS_TOKEN_KEY);
          } catch (storageError) {
            console.error("Could not clear the expired CloudVault sign-in session.", storageError);
          }
          setAuthNotice("Your session expired. Sign in again to continue.");
        }
      }).finally(() => {
        setLoaded(true);
        setAppReady(true);
      });
      return;
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { items?: DriveItem[]; shares?: FileShare[]; dark?: boolean; view?: "grid" | "list"; preference?: typeof preference };
        if (Array.isArray(parsed.items)) setItems(parsed.items);
        if (Array.isArray(parsed.shares)) setShares(parsed.shares);
        if (typeof parsed.dark === "boolean") setDark(parsed.dark);
        if (parsed.view === "grid" || parsed.view === "list") setView(parsed.view);
        if (parsed.preference) setPreference(parsed.preference);
      }
    } catch (error) {
      console.error("Could not load CloudVault demo state from local storage.", error);
      setToast("Saved demo data could not be loaded. The sample workspace is available.");
    } finally {
      setLoaded(true);
      setAppReady(true);
    }
  }, []);

  useEffect(() => {
    if (!loaded || isBackendConfigured) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ items, shares, dark, view, preference }));
    } catch (error) {
      console.error("Could not save CloudVault demo state to local storage.", error);
      setToast("Your browser could not save this demo workspace.");
    }
  }, [items, shares, dark, view, preference, loaded]);

  useEffect(() => {
    if (!loaded || !isBackendConfigured) return;
    try {
      localStorage.setItem(UI_STORAGE_KEY, JSON.stringify({ dark, view, preference }));
    } catch (error) {
      console.error("Could not save CloudVault display preferences.", error);
      setToast("Your browser could not save display preferences.");
    }
  }, [dark, view, preference, loaded]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    if (!isBackendConfigured || !authToken) return;
    const activeRequest = ++requestId.current;
    let active = true;
    setDataLoading(true);
    const timer = setTimeout(() => {
      const listSection = section === "Storage" ? "Recent" : section;
      const listPromise = section === "Settings"
        ? Promise.resolve<DriveItem[] | null>(null)
        : apiClient.files.list(authToken, listSection, folderId, query, sort, sortDirection);
      void Promise.all([listPromise, apiClient.files.getStorage(authToken)]).then(([remoteItems, usage]) => {
        if (!active || activeRequest !== requestId.current) return;
        if (remoteItems) setItems(remoteItems);
        setRemoteStorage(usage);
        setDataLoading(false);
      }).catch((error: unknown) => {
        if (!active || activeRequest !== requestId.current) return;
        setDataLoading(false);
        if (error instanceof Error && "status" in error && error.status === 401) {
          try {
            sessionStorage.removeItem(ACCESS_TOKEN_KEY);
          } catch (storageError) {
            console.error("Could not clear the expired CloudVault sign-in session.", storageError);
          }
          setAuthToken(null);
          setUser(null);
          setAuthNotice("Your session expired. Sign in again to continue.");
          return;
        }
        setToast(error instanceof Error ? error.message : "Could not load workspace data.");
      });
    }, query.trim() ? 250 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [authToken, section, folderId, query, sort, sortDirection]);

  useEffect(() => {
    if (!toast) return;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3800);
    return () => { if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, [toast]);

  useEffect(() => () => uploadIntervals.current.forEach(clearInterval), []);

  const storage = useMemo(() => remoteStorage ?? storageService.summarize(items, TOTAL_STORAGE), [remoteStorage, items]);
  const usedPercent = Math.min(100, Math.round((storage.usedBytes / storage.totalBytes) * 100));
  const currentFolder = folderTrail[folderTrail.length - 1] ?? items.find((item) => item.id === folderId && item.kind === "folder");
  const breadcrumbs = folderTrail;

  const displayedItems = useMemo(() => {
    if (isBackendConfigured) return items;
    if (query.trim()) return fileService.search(items.filter((item) => !item.trashed), query);
    let result = items.filter((item) => {
      if (section === "Trash") return item.trashed;
      if (item.trashed) return false;
      if (section === "Shared with me") return item.shared;
      if (section === "Starred") return item.starred;
      if (section === "Recent") return item.kind !== "folder";
      if (section === "My Drive") return item.parentId === folderId;
      return false;
    });
    if (section === "Recent") result = [...result].sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
    return result;
  }, [items, section, folderId, query]);

  const navigate = (next: AppSection) => {
    setSection(next);
    setFolderId(null);
    setFolderTrail([]);
    setSelectedIds([]);
    setQuery("");
  };
  const toggleSelection = (id: string, multi: boolean) => {
    setSelectedIds((previous) => multi
      ? previous.includes(id) ? previous.filter((selected) => selected !== id) : [...previous, id]
      : [id]);
  };
  const openItem = (item: DriveItem) => {
    if (item.kind === "folder") {
      setFolderId(item.id);
      setFolderTrail((previous) => [...previous, item]);
      setSection("My Drive");
      setSelectedIds([]);
      setQuery("");
    } else {
      setPreviewItem(item);
      setPreviewUrl(null);
      const currentPreviewRequest = ++previewRequestId.current;
      const canPreview = ["pdf", "image", "video", "text"].includes(item.kind);
      if (isBackendConfigured && authToken && canPreview) {
        setPreviewLoading(true);
        void apiClient.files.getPreviewUrl(authToken, item).then(({ previewUrl: url }) => {
          if (currentPreviewRequest === previewRequestId.current) setPreviewUrl(url);
        }).catch((error: unknown) => {
          if (currentPreviewRequest === previewRequestId.current) setToast(error instanceof Error ? error.message : "Could not load this file preview.");
        }).finally(() => {
          if (currentPreviewRequest === previewRequestId.current) setPreviewLoading(false);
        });
      } else {
        setPreviewLoading(false);
      }
    }
  };
  const refreshRemote = async () => {
    if (!isBackendConfigured || !authToken) return;
    const listSection = section === "Storage" ? "Recent" : section;
    const [remoteItems, usage] = await Promise.all([
      section === "Settings" ? Promise.resolve(null) : apiClient.files.list(authToken, listSection, folderId, query, sort, sortDirection),
      apiClient.files.getStorage(authToken),
    ]);
    if (remoteItems) setItems(remoteItems);
    setRemoteStorage(usage);
  };
  const runRemote = async (operation: () => Promise<unknown>, successMessage: string): Promise<boolean> => {
    try {
      await operation();
      setToast(successMessage);
      try {
        await refreshRemote();
      } catch (error) {
        setToast(`${successMessage}. Could not refresh the workspace: ${error instanceof Error ? error.message : "request failed"}`);
      }
      return true;
    } catch (error) {
      setToast(error instanceof Error ? error.message : "The operation could not be completed.");
      return false;
    }
  };
  const openShare = async (item: DriveItem) => {
    if (!isBackendConfigured || !authToken) {
      setShareItem(item);
      return;
    }
    try {
      const [collaborators, links] = await Promise.all([
        apiClient.files.listShares(authToken, item),
        apiClient.files.listShareLinks(authToken, item),
      ]);
      setShares((previous) => [...previous.filter((share) => share.fileId !== item.id), ...collaborators]);
      const activeLink = links.find((link) => !link.expiresAt || new Date(link.expiresAt).getTime() > Date.now()) ?? null;
      let cached: { id: string; url: string } | null = null;
      try {
        const raw = sessionStorage.getItem(`cloudvault-share-url:${item.id}`);
        if (raw) cached = JSON.parse(raw) as { id: string; url: string };
      } catch (error) {
        console.error("Could not read the cached share URL.", error);
      }
      setShareLink(activeLink ? { ...activeLink, url: cached?.id === activeLink.id ? cached.url : undefined } : null);
      setShareItem(item);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not load sharing settings.");
    }
  };
  const openMove = async (item: DriveItem) => {
    if (!isBackendConfigured || !authToken) {
      setMoveFolders(items.filter((entry) => entry.kind === "folder" && !entry.trashed));
      setMoveItem(item);
      return;
    }
    try {
      setMoveFolders(await apiClient.files.listFolders(authToken));
      setMoveItem(item);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not load destination folders.");
    }
  };

  const handleAction = (action: ItemAction, item: DriveItem) => {
    if (action === "rename") setRenameItem(item);
    if (action === "move") void openMove(item);
    if (action === "share") void openShare(item);
    if (action === "details") setDetailItem(item);
    if (action === "star") {
      if (isBackendConfigured && authToken) {
        void runRemote(() => apiClient.files.star(authToken, item, !item.starred), item.starred ? "Removed from starred" : "Added to starred");
      } else {
        setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, starred: !entry.starred } : entry));
        setToast(item.starred ? "Removed from starred" : "Added to starred");
      }
    }
    if (action === "download") {
      if (isBackendConfigured && authToken) void runRemote(() => apiClient.files.download(authToken, item), `Preparing “${item.name}” for download`);
      else setToast(`Download is a demo action — “${item.name}” is not stored in the cloud.`);
    }
    if (action === "copy") {
      if (isBackendConfigured && authToken) {
        if (item.kind === "folder") {
          setToast("Folder copies are not supported by the backend yet.");
          return;
        }
        void runRemote(() => apiClient.files.copy(authToken, item), "File copy created");
      } else {
        const copy: DriveItem = { ...item, id: `copy-${Date.now()}`, name: `${item.name.replace(/(\.[^.]+)$/, " (copy)$1")}`, modifiedAt: new Date().toISOString().slice(0, 10), starred: false, shared: false, trashed: false };
        setItems((previous) => [...previous, copy]);
        setToast("A local demo copy was created");
      }
    }
    if (action === "delete") setConfirmation({ title: "Move to trash?", message: `“${item.name}” will be moved to Trash. You can restore it later.`, label: "Move to trash", item, action });
    if (action === "permanent") setConfirmation({ title: "Delete permanently?", message: `“${item.name}” will be permanently removed. This can’t be undone.`, label: "Delete permanently", item, action });
    if (action === "restore") {
      if (isBackendConfigured && authToken) void runRemote(() => apiClient.files.restore(authToken, item), "Item restored to My Drive");
      else {
        setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, trashed: false, parentId: null } : entry));
        setToast("Item restored to My Drive");
      }
    }
  };

  const confirmAction = async () => {
    if (!confirmation) return;
    const { item, action } = confirmation;
    if (isBackendConfigured && authToken) {
      setConfirmation(null);
      let successMessage = "";
      try {
        if (action === "delete") await apiClient.files.trash(authToken, item);
        else if (action === "permanent") await apiClient.files.permanentlyDelete(authToken, item);
        else if (action === "empty") await apiClient.files.emptyTrash(authToken);
        else {
          const ids = confirmation.itemIds ?? [];
          let deletedCount = 0;
          const errors: string[] = [];
          for (const id of ids) {
            const selected = items.find((entry) => entry.id === id);
            if (!selected) continue;
            try {
              await apiClient.files.trash(authToken, selected);
              deletedCount += 1;
            } catch (error) {
              errors.push(error instanceof Error ? error.message : selected.name);
            }
          }
          successMessage = errors.length
            ? `${deletedCount} of ${ids.length} items moved to Trash. ${errors[0]}`
            : `${deletedCount} items moved to Trash`;
        }
        if (!successMessage) successMessage = action === "empty" ? "Trash emptied" : action === "permanent" ? "Permanently deleted" : "Moved to Trash";
        setSelectedIds([]);
        if (detailItem?.id === item.id) setDetailItem(null);
        setToast(successMessage);
      } catch (error) {
        setToast(error instanceof Error ? error.message : "The delete operation could not be completed.");
        return;
      }
      try {
        await refreshRemote();
      } catch (error) {
        setToast(`${successMessage}. Could not refresh the workspace: ${error instanceof Error ? error.message : "request failed"}`);
      }
      return;
    }
    if (action === "delete") {
      setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, trashed: true, parentId: null } : entry));
      setToast("Moved to Trash");
    } else if (action === "empty") {
      const trashedIds = new Set(items.filter((entry) => entry.trashed).map((entry) => entry.id));
      setItems((previous) => previous.filter((entry) => !entry.trashed));
      setShares((previous) => previous.filter((share) => !trashedIds.has(share.fileId)));
      setToast("Trash emptied");
    } else if (action === "bulkDelete") {
      const selected = new Set(confirmation.itemIds ?? []);
      setItems((previous) => previous.map((entry) => selected.has(entry.id) ? { ...entry, trashed: true, parentId: null } : entry));
      setToast(`${selected.size} items moved to Trash`);
    } else {
      setItems((previous) => previous.filter((entry) => entry.id !== item.id));
      setShares((previous) => previous.filter((share) => share.fileId !== item.id));
      setToast("Permanently deleted");
    }
    setConfirmation(null);
    setSelectedIds((previous) => confirmation.action === "empty" || confirmation.action === "bulkDelete" ? [] : previous.filter((id) => id !== item.id));
    if (detailItem?.id === item.id) setDetailItem(null);
  };

  const uploadFiles = (files: File[]) => {
    files.forEach((file) => {
      const id = `task-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
      const isTooLarge = !isBackendConfigured && file.size > 500_000_000;
      const task: UploadTask = { id, name: file.name, size: file.size, progress: isTooLarge ? 0 : isBackendConfigured ? 0 : 5, status: isTooLarge ? "error" : "uploading" };
      setUploadTasks((previous) => [...previous, task]);
      if (isTooLarge) {
        setUploadTasks((previous) => previous.map((entry) => entry.id === id ? { ...entry, status: "error" } : entry));
        setToast(`${file.name} exceeds the 500 MB upload limit.`);
        return;
      }
      if (isBackendConfigured && authToken) {
        void apiClient.files.upload(authToken, file, section === "My Drive" ? folderId : null, (progress) => {
          setUploadTasks((previous) => previous.map((entry) => entry.id === id ? { ...entry, progress } : entry));
        }).then(async () => {
          setUploadTasks((previous) => previous.map((entry) => entry.id === id ? { ...entry, progress: 100, status: "complete" } : entry));
          try {
            await refreshRemote();
          } catch (error) {
            setToast(`“${file.name}” uploaded. Could not refresh the workspace: ${error instanceof Error ? error.message : "request failed"}`);
          }
        }).catch((error: unknown) => {
          setUploadTasks((previous) => previous.map((entry) => entry.id === id ? { ...entry, status: "error" } : entry));
          if (error instanceof ApiError && error.status === 401) {
            logout();
            setAuthNotice("Your session expired. Sign in again to continue.");
            return;
          }
          setToast(error instanceof Error ? error.message : `Upload failed for ${file.name}.`);
        });
        return;
      }
      let progress = 5;
      const interval = setInterval(() => {
        progress = Math.min(100, progress + 19);
        setUploadTasks((previous) => previous.map((entry) => entry.id === id ? { ...entry, progress, status: progress === 100 ? "complete" : "uploading" } : entry));
        if (progress === 100) {
          clearInterval(interval);
          setItems((previous) => [...previous, uploadService.toDriveItem(file, section === "My Drive" ? folderId : null)]);
        }
      }, 240);
      uploadIntervals.current.push(interval);
    });
  };

  const submitAuth = async (mode: "login" | "register", name: string, email: string, password: string) => {
    const session = mode === "register"
      ? await apiClient.auth.register(name, email, password)
      : await apiClient.auth.login(email, password);
    sessionStorage.setItem(ACCESS_TOKEN_KEY, session.token);
    setAuthNotice("");
    setAuthToken(session.token);
    setUser(session.user);
    setDataLoading(true);
    setAppReady(true);
  };
  const logout = () => {
    try {
      sessionStorage.removeItem(ACCESS_TOKEN_KEY);
      for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
        const key = sessionStorage.key(index);
        if (key?.startsWith("cloudvault-share-url:")) sessionStorage.removeItem(key);
      }
    } catch (error) {
      console.error("Could not clear the CloudVault sign-in session.", error);
      setToast("Could not clear the saved sign-in session in this browser.");
      return;
    }
    setAuthToken(null);
    setUser(null);
    setItems([]);
    setShares([]);
    setRemoteStorage(null);
    setSelectedIds([]);
    setShareItem(null);
    setAppReady(true);
  };
  const toggleShareLink = async (enabled: boolean, expiration: string): Promise<boolean> => {
    if (!shareItem || !authToken) return false;
    try {
      if (enabled) {
        const days = expiration === "Never" ? null : Number.parseInt(expiration, 10);
        const expiresAt = days ? new Date(Date.now() + days * 86_400_000).toISOString() : undefined;
        const created = await apiClient.files.createShareLink(authToken, shareItem, expiresAt);
        setShareLink(created);
        try {
          sessionStorage.setItem(`cloudvault-share-url:${shareItem.id}`, JSON.stringify({ id: created.id, url: created.url }));
        } catch (error) {
          console.error("Could not cache the newly created share URL for this browser session.", error);
        }
      } else if (shareLink) {
        await apiClient.files.revokeShareLink(authToken, shareItem, shareLink.id);
        setShareLink(null);
        try {
          sessionStorage.removeItem(`cloudvault-share-url:${shareItem.id}`);
        } catch (error) {
          console.error("Could not remove the cached share URL.", error);
        }
      }
      try {
        await refreshRemote();
      } catch (error) {
        setToast(`Link access was updated. Could not refresh the workspace: ${error instanceof Error ? error.message : "request failed"}`);
      }
      return true;
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not update link access.");
      return false;
    }
  };

  if (isBackendConfigured && !appReady) {
    return <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] text-[12px] muted dark:bg-[#11141b]">Connecting to CloudVault…</main>;
  }
  if (isBackendConfigured && (!authToken || !user)) {
    return <AuthScreen onSubmit={submitAuth} notice={authNotice} />;
  }
  if (!user) return null;

  const sectionTitle = section === "My Drive" ? "My Drive" : section;
  const isLibrary = section === "My Drive" || section === "Shared with me" || section === "Recent" || section === "Starred" || section === "Trash";

  return <div className="min-h-screen">
    <AppSidebar section={section} user={user} backendConnected={isBackendConfigured} onNavigate={navigate} usedPercent={usedPercent} usedBytes={storage.usedBytes} totalBytes={storage.totalBytes} onUpgrade={() => setToast("Plan upgrades will be available when billing is connected.")} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
    <div className="min-h-screen lg:pl-[248px]">
      <TopNavbar user={user} backendConnected={isBackendConfigured} onLogout={isBackendConfigured ? logout : undefined} onSettings={() => navigate("Settings")} onHelp={() => setToast("Help and support are not connected to a service yet.")} query={query} onQueryChange={(value) => { setQuery(value); if (value) { setFolderId(null); setFolderTrail([]); } }} onUpload={() => setDialog("upload")} dark={dark} onToggleTheme={() => setDark(!dark)} onMenu={() => setMobileOpen(true)} />
      <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 lg:px-9">
        {isLibrary && <div>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="mb-2 flex items-center gap-1.5 text-[10px] muted">
                <button onClick={() => { setFolderId(null); setFolderTrail([]); setSection("My Drive"); }} className={`hover:ink ${section === "My Drive" ? "text-[#625bf6]" : ""}`}>{section === "My Drive" ? "My Drive" : "Workspace"}</button>
                {section === "My Drive" && breadcrumbs.map((folder, index) => <span key={folder.id} className="flex items-center gap-1.5"><ChevronRight size={12} /><button onClick={() => { setFolderId(folder.id); setFolderTrail(breadcrumbs.slice(0, index + 1)); }} className={index === breadcrumbs.length - 1 ? "font-semibold ink" : "hover:ink"}>{folder.name}</button></span>)}
              </div>
              <h1 className="text-[22px] font-semibold tracking-[-.6px] ink">{section === "My Drive" && currentFolder ? currentFolder.name : sectionTitle}</h1>
              <p className="mt-1 text-[11px] muted">{section === "My Drive" ? "Everything you need, all in one place." : section === "Shared with me" ? "Files and folders people have shared with you." : section === "Trash" ? "Items in Trash are removed after 30 days." : section === "Starred" ? "Your most important files, collected in one place." : "Your recently opened files."}</p>
            </div>
            <div className="flex items-center gap-2">
              {section !== "Trash" && <button onClick={() => setDialog("upload")} className="flex h-9 items-center gap-1.5 rounded-lg bg-[#625bf6] px-3 text-[11px] font-semibold text-white hover:bg-[#554de5]"><Upload size={15} />Upload files</button>}
              {section === "Trash" && displayedItems.length > 0 && <button onClick={() => setConfirmation({ title: "Empty Trash?", message: "All items in Trash will be permanently deleted. This can’t be undone.", label: "Empty Trash", item: displayedItems[0], action: "empty" })} className="flex h-9 items-center gap-1.5 rounded-lg border border-[#f1cdcd] px-3 text-[11px] font-semibold text-[#d84a4a] hover:bg-[#fff1f1]"><Trash2 size={14} />Empty trash</button>}
            </div>
          </div>
          {section === "Trash" && displayedItems.length > 0 && <div className="mb-3 flex items-center gap-2 rounded-lg bg-[#fff7e8] px-3 py-2 text-[10px] text-[#956213] dark:bg-[#342c1d] dark:text-[#f3ca79]"><Info size={14} />Items are automatically deleted forever after 30 days in Trash.</div>}
          {selectedIds.length > 0 && section !== "Trash" && <div className="mb-3 flex items-center gap-3 rounded-xl border border-[#d9d6ff] bg-[#f7f6ff] px-3 py-2 dark:bg-[#242335]"><span className="text-[11px] font-semibold text-[#554de5] dark:text-[#aaa5ff]">{selectedIds.length} selected</span><button onClick={() => {
            if (isBackendConfigured && authToken) {
              const selected = items.filter((item) => selectedIds.includes(item.id));
              void (async () => {
                try {
                  for (const item of selected) if (!item.starred) await apiClient.files.star(authToken, item, true);
                  await refreshRemote();
                  setToast("Selected items added to starred");
                } catch (error) {
                  setToast(error instanceof Error ? error.message : "Could not star the selected items.");
                } 
              })();
            } else setItems((previous) => previous.map((item) => selectedIds.includes(item.id) ? { ...item, starred: true } : item));
          }} className="rounded-md px-2 py-1 text-[10px] font-medium ink hover:soft">Add to starred</button><button onClick={() => setConfirmation({ title: `Move ${selectedIds.length} items to Trash?`, message: "You can restore these files from Trash later.", label: "Move to trash", item: items.find((item) => item.id === selectedIds[0]) ?? seedItems[0], action: "bulkDelete", itemIds: selectedIds })} className="rounded-md px-2 py-1 text-[10px] font-medium text-[#d84a4a] hover:bg-[#fff1f1]">Move to trash</button><button onClick={() => setSelectedIds([])} className="ml-auto rounded-md p-1 muted hover:soft" aria-label="Clear selection"><X size={14} /></button></div>}
          {dataLoading && <div role="status" className="mb-2 flex items-center gap-2 text-[10px] muted">Loading workspace…</div>}
          <FileExplorer items={dataLoading ? [] : displayedItems} selectedIds={selectedIds} onSelect={toggleSelection} onOpen={openItem} onAction={handleAction} view={view} onViewChange={setView} sort={sort} sortDirection={sortDirection} onSortChange={setSort} onSortDirectionChange={() => setSortDirection((direction) => direction === "asc" ? "desc" : "asc")} section={section === "My Drive" && !folderId ? "My Drive" : section === "My Drive" ? "Folder" : section} ownerName={user.name} ownerInitials={user.initials} />
        </div>}
        {section === "Storage" && <StoragePage storage={storage} items={items} onNavigate={navigate} onToast={setToast} />}
        {section === "Settings" && <SettingsPage tab={settingsTab} setTab={setSettingsTab} preference={preference} setPreference={setPreference} dark={dark} setDark={setDark} onToast={setToast} user={user} backendConnected={isBackendConfigured} />}
        {!isLibrary && section !== "Storage" && section !== "Settings" && <div className="rounded-xl border line surface p-8 text-center text-[12px] muted">This section isn’t available.</div>}
      </main>
      <footer className="mx-auto flex max-w-[1500px] items-center justify-between px-4 pb-6 text-[9px] muted sm:px-7 lg:px-9"><span>CloudVault · Personal workspace</span><span className="flex items-center gap-1"><CircleHelp size={12} /> Help center</span></footer>
    </div>

    {dialog === "upload" && <UploadDialog tasks={uploadTasks} onClose={() => setDialog(null)} onUpload={uploadFiles} backendConnected={isBackendConfigured} />}
    {renameItem && <RenameDialog item={renameItem} onClose={() => setRenameItem(null)} onRename={(name) => {
      if (isBackendConfigured && authToken) {
        void runRemote(() => apiClient.files.rename(authToken, renameItem, name), "Name updated").then((success) => { if (success) setRenameItem(null); });
      } else {
        setItems((previous) => fileService.rename(previous, renameItem.id, name));
        setToast("Name updated");
        setRenameItem(null);
      }
    }} />}
    {moveItem && <MoveDialog item={moveItem} folders={moveFolders} onClose={() => setMoveItem(null)} onMove={(target) => {
      if (isBackendConfigured && authToken) {
        void runRemote(() => apiClient.files.move(authToken, moveItem, target), "Item moved").then((success) => { if (success) setMoveItem(null); });
      } else {
        setItems((previous) => fileService.move(previous, moveItem.id, target));
        setToast("Item moved");
        setMoveItem(null);
      }
    }} />}
    {shareItem && <ShareDialog item={shareItem} shares={shares} link={shareLink} backendConnected={isBackendConfigured} onClose={() => { setShareItem(null); setShareLink(null); }} onAddShare={(email, permission) => {
      if (shares.some((share) => share.fileId === shareItem.id && share.email.toLowerCase() === email.toLowerCase())) { setToast("This person already has access"); return; }
      if (isBackendConfigured && authToken) {
        void apiClient.files.addShare(authToken, shareItem, email, permission).then(async (share) => {
          setShares((previous) => [...previous, share]);
          setToast("Collaborator added");
          try {
            await refreshRemote();
          } catch (error) {
            setToast(`Collaborator added. Could not refresh the workspace: ${error instanceof Error ? error.message : "request failed"}`);
          }
        }).catch((error: unknown) => setToast(error instanceof Error ? error.message : "Could not add collaborator."));
      } else {
        setShares((previous) => [...previous, sharingService.create(shareItem.id, email, permission)]);
        setItems((previous) => previous.map((item) => item.id === shareItem.id ? { ...item, shared: true } : item));
        setToast("Invitation added to this local demo");
      }
    }} onPermissionChange={(email, permission) => {
      const currentShare = shares.find((share) => share.fileId === shareItem.id && share.email === email);
      if (!currentShare) return;
      if (isBackendConfigured && authToken) {
        void apiClient.files.updateShare(authToken, shareItem, currentShare, permission).then((updated) => {
          setShares((previous) => previous.map((share) => share.id === updated.id ? updated : share));
          setToast("Permission updated");
        }).catch((error: unknown) => setToast(error instanceof Error ? error.message : "Could not update permission."));
      } else setShares((previous) => previous.map((share) => share.fileId === shareItem.id && share.email === email ? { ...share, permission } : share));
    }} onToggleLink={toggleShareLink} onToast={setToast} />}
    {previewItem && <FilePreviewDialog item={previewItem} previewUrl={previewUrl} loading={previewLoading} backendConnected={isBackendConfigured} onClose={() => { previewRequestId.current += 1; setPreviewItem(null); setPreviewUrl(null); }} onDownload={() => handleAction("download", previewItem)} onShare={() => { void openShare(previewItem); setPreviewItem(null); setPreviewUrl(null); }} />}
    {detailItem && <DetailsPanel item={items.find((item) => item.id === detailItem.id) ?? detailItem} shares={shares.filter((share) => share.fileId === detailItem.id)} ownerName={user.name} onClose={() => setDetailItem(null)} onShare={() => { void openShare(detailItem); setDetailItem(null); }} />}
    {confirmation && <ConfirmationDialog title={confirmation.title} message={confirmation.message} confirmLabel={confirmation.label} danger onClose={() => setConfirmation(null)} onConfirm={confirmAction} />}
    {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[100] flex max-w-[calc(100%-32px)] -translate-x-1/2 items-center gap-2 rounded-xl bg-[#20242e] px-4 py-3 text-[11px] text-white shadow-xl"><Check size={15} className="shrink-0 text-[#85d7ad]" /><span>{toast}</span><button aria-label="Dismiss notification" onClick={() => setToast("")} className="ml-1 rounded p-0.5 text-white/60 hover:text-white"><X size={13} /></button></div>}
  </div>;
}

function StoragePage({ storage, items, onNavigate, onToast }: { storage: ReturnType<typeof storageService.summarize>; items: DriveItem[]; onNavigate: (section: AppSection) => void; onToast: (message: string) => void }) {
  const categories = [
    { kind: "video" as const, label: "Videos", color: "#f29b67" },
    { kind: "image" as const, label: "Images", color: "#b477d8" },
    { kind: "pdf" as const, label: "Documents", color: "#f06d6d" },
    { kind: "sheet" as const, label: "Spreadsheets", color: "#50aa7c" },
    { kind: "zip" as const, label: "Archives", color: "#7784a0" },
    { kind: "text" as const, label: "Other", color: "#aab2c0" },
  ];
  const largest = items.filter((item) => !item.trashed && item.kind !== "folder").sort((a, b) => b.size - a.size).slice(0, 4);
  const percentage = Math.round(storage.usedBytes / storage.totalBytes * 100);
  return <div className="mx-auto max-w-[1120px]">
    <div className="mb-6"><div className="mb-2 text-[10px] muted">Workspace <ChevronRight size={12} className="mx-1 inline" /> Storage</div><h1 className="text-[22px] font-semibold tracking-[-.6px] ink">Storage</h1><p className="mt-1 text-[11px] muted">Understand how your workspace is using its space.</p></div>
    <div className="grid gap-4 lg:grid-cols-[1.15fr_.85fr]">
      <section className="rounded-xl border line surface p-5 shadow-panel sm:p-6">
        <div className="flex items-start justify-between"><div><p className="text-[11px] font-semibold ink">Storage overview</p><p className="mt-1 text-[10px] muted">Your personal workspace</p></div><span className="rounded-full bg-[#f0efff] px-2.5 py-1 text-[9px] font-semibold text-[#625bf6] dark:bg-[#302d4e]">Personal</span></div>
        <div className="mt-7 flex items-end gap-2"><strong className="text-[30px] font-semibold tracking-[-1px] ink">{formatBytes(storage.usedBytes)}</strong><span className="pb-1 text-[11px] muted">of {formatBytes(storage.totalBytes)} used</span></div>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full soft"><div className="h-full min-w-[2px] rounded-full bg-[#625bf6]" style={{ width: `${Math.max(percentage, .5)}%` }} /></div>
        <div className="mt-2 flex justify-between text-[10px] muted"><span>{percentage}% used</span><span>{formatBytes(storage.totalBytes - storage.usedBytes)} available</span></div>
        <div className="mt-6 grid grid-cols-3 gap-3 border-t line pt-5">
          <Metric label="Total storage" value={formatBytes(storage.totalBytes)} />
          <Metric label="Used storage" value={formatBytes(storage.usedBytes)} />
          <Metric label="Available" value={formatBytes(storage.totalBytes - storage.usedBytes)} />
        </div>
      </section>
      <section className="rounded-xl border line surface p-5 shadow-panel sm:p-6">
        <h2 className="text-[11px] font-semibold ink">Storage by file type</h2><p className="mt-1 text-[10px] muted">Distribution of your stored files.</p>
        <div className="mt-5 space-y-3.5">{categories.map((category) => {
          const bytes = storage.byKind[category.kind];
          const pct = storage.usedBytes ? bytes / storage.usedBytes * 100 : 0;
          return <div key={category.kind}><div className="mb-1.5 flex items-center justify-between text-[10px]"><span className="flex items-center gap-2 ink"><span className="h-2 w-2 rounded-full" style={{ background: category.color }} />{category.label}</span><span className="muted">{formatBytes(bytes)}</span></div><div className="h-1.5 overflow-hidden rounded-full soft"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: category.color }} /></div></div>;
        })}</div>
      </section>
      <section className="rounded-xl border line surface p-5 shadow-panel lg:col-span-2">
        <div className="mb-4 flex items-center justify-between"><div><h2 className="text-[11px] font-semibold ink">Largest files</h2><p className="mt-1 text-[10px] muted">Your files using the most space.</p></div><button onClick={() => onNavigate("My Drive")} className="text-[10px] font-semibold text-[#625bf6] hover:underline">View all files</button></div>
        <div className="divide-y line">{largest.map((item) => <div key={item.id} className="flex items-center gap-3 py-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg soft"><FileIcon kind={item.kind} size={16} /></span><span className="min-w-0 flex-1 truncate text-[11px] font-medium ink">{item.name}</span><span className="hidden text-[10px] muted sm:block">{formatDate(item.modifiedAt)}</span><span className="w-16 text-right text-[10px] font-medium ink">{formatBytes(item.size)}</span></div>)}</div>
      </section>
    </div>
    <div className="mt-4 flex items-center justify-between rounded-xl border line surface p-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#fff4df] text-[#be8530]"><Zap size={17} /></span><span><b className="block text-[11px] font-semibold ink">Need more space?</b><span className="mt-1 block text-[10px] muted">Upgrade your plan to store more files.</span></span></div><button onClick={() => onToast("Plan upgrades will be available when billing is connected.")} className="rounded-lg border line px-3 py-2 text-[10px] font-semibold ink hover:soft">Explore plans</button></div>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[9px] muted">{label}</p><p className="mt-1 text-[13px] font-semibold ink">{value}</p></div>;
}

function SettingsPage({ tab, setTab, preference, setPreference, dark, setDark, onToast, user, backendConnected }: {
  tab: SettingsTab; setTab: (tab: SettingsTab) => void;
  preference: { emailUpdates: boolean; sharedActivity: boolean; productTips: boolean; twoFactor: boolean };
  setPreference: (value: typeof preference) => void; dark: boolean; setDark: (value: boolean) => void; onToast: (message: string) => void;
  user: User; backendConnected: boolean;
}) {
  const tabs: { name: SettingsTab; icon: typeof Settings2 }[] = [
    { name: "Profile", icon: UsersRound }, { name: "Account", icon: HardDrive },
    { name: "Security", icon: ShieldCheck }, { name: "Notifications", icon: Bell },
    { name: "Appearance", icon: Settings2 },
  ];
  const toggle = (key: keyof typeof preference) => setPreference({ ...preference, [key]: !preference[key] });
  return <div className="mx-auto max-w-[1050px]">
    <div className="mb-6"><div className="mb-2 text-[10px] muted">Workspace <ChevronRight size={12} className="mx-1 inline" /> Settings</div><h1 className="text-[22px] font-semibold tracking-[-.6px] ink">Settings</h1><p className="mt-1 text-[11px] muted">Manage your profile, preferences, and account security.</p></div>
    <div className="grid gap-4 md:grid-cols-[205px_1fr]">
      <nav className="flex gap-1 overflow-x-auto rounded-xl border line surface p-2 md:block md:h-fit md:space-y-1">
        {tabs.map(({ name, icon: Icon }) => <button key={name} onClick={() => setTab(name)} className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[11px] font-medium md:w-full ${tab === name ? "bg-[#f0efff] text-[#554de5] dark:bg-[#302d4e] dark:text-[#aaa5ff]" : "muted hover:soft"}`}><Icon size={15} />{name}</button>)}
      </nav>
      <section className="min-h-[400px] rounded-xl border line surface p-5 shadow-panel sm:p-6">
        {tab === "Profile" && <><h2 className="text-[13px] font-semibold ink">Profile information</h2><p className="mt-1 text-[10px] muted">Your personal information in CloudVault.</p><div className="mt-6 flex items-center gap-3"><span className="flex h-14 w-14 items-center justify-center rounded-full text-[15px] font-semibold text-[#6744a4]" style={{ background: user.color }}>{user.initials}</span><div><p className="text-[12px] font-semibold ink">{user.name}</p><p className="mt-1 text-[10px] muted">Profile photo · {user.email}</p></div><button onClick={() => onToast("Profile editing is not available in the account API yet.")} className="ml-auto rounded-lg border line px-3 py-2 text-[10px] font-semibold ink hover:soft">Edit profile</button></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><SettingsField label="Full name" value={user.name} /><SettingsField label="Email address" value={user.email} /><SettingsField label="Workspace" value="Personal workspace" /><SettingsField label="Member since" value="—" /></div></>}
        {tab === "Account" && <><h2 className="text-[13px] font-semibold ink">Account details</h2><p className="mt-1 text-[10px] muted">Your plan and storage information.</p><div className="mt-5 rounded-xl border line soft p-4"><div className="flex items-center justify-between"><div><p className="text-[11px] font-semibold ink">CloudVault personal</p><p className="mt-1 text-[10px] muted">Storage limit is configured by the service.</p></div><span className="rounded-full bg-[#e8f7ef] px-2.5 py-1 text-[9px] font-semibold text-[#258455]">Active</span></div><button onClick={() => onToast("Plan upgrades will be available when billing is connected.")} className="mt-4 rounded-lg bg-[#625bf6] px-3 py-2 text-[10px] font-semibold text-white">Explore plans</button></div><div className="mt-5"><SettingsField label="Account ID" value={user.id} /></div><div className="mt-5 border-t line pt-4"><h3 className="text-[11px] font-semibold text-[#d84a4a]">Delete account</h3><p className="mt-1 text-[10px] muted">Account deletion must be handled through the account service.</p><button onClick={() => onToast("Account deletion is not available in the account API yet.")} className="mt-3 rounded-lg border border-[#f1cdcd] px-3 py-2 text-[10px] font-semibold text-[#d84a4a] hover:bg-[#fff1f1]">Delete account</button></div></>}
        {tab === "Security" && <><h2 className="text-[13px] font-semibold ink">Security</h2><p className="mt-1 text-[10px] muted">Protect your CloudVault account.</p><div className="mt-5 divide-y line"><div className="flex items-center gap-3 py-4"><span className="flex h-9 w-9 items-center justify-center rounded-lg soft"><LockKeyhole size={16} className="muted" /></span><span className="flex-1"><b className="block text-[11px] font-medium ink">Password</b><span className="mt-1 block text-[10px] muted">Managed by the configured authentication service.</span></span><button onClick={() => onToast("Password changes are not available in the account API yet.")} className="rounded-lg border line px-3 py-2 text-[10px] font-semibold ink hover:soft">Change</button></div><PreferenceRow title="Two-factor authentication" description="Add an extra layer of security to your account." value={preference.twoFactor} onChange={() => toggle("twoFactor")} /></div><div className="mt-5 rounded-lg bg-[#f3f5f9] p-3 text-[10px] leading-5 muted dark:bg-[#222630]"><b className="font-semibold ink">{backendConnected ? "Security settings:" : "Demo note:"}</b> {backendConnected ? "Two-factor authentication is a local preference; the backend does not expose a 2FA endpoint yet." : "Authentication and security settings are visual preferences only until an auth service is connected."}</div></>}
        {tab === "Notifications" && <><h2 className="text-[13px] font-semibold ink">Notification preferences</h2><p className="mt-1 text-[10px] muted">Choose what you’d like to hear about.</p><div className="mt-5 divide-y line"><PreferenceRow title="Email updates" description="Important account updates and activity." value={preference.emailUpdates} onChange={() => toggle("emailUpdates")} /><PreferenceRow title="Shared file activity" description="When someone shares a file or mentions you." value={preference.sharedActivity} onChange={() => toggle("sharedActivity")} /><PreferenceRow title="Product tips" description="Helpful tips to make the most of CloudVault." value={preference.productTips} onChange={() => toggle("productTips")} /></div></>}
        {tab === "Appearance" && <><h2 className="text-[13px] font-semibold ink">Appearance</h2><p className="mt-1 text-[10px] muted">Personalize how CloudVault looks on this device.</p><div className="mt-5"><p className="mb-2 text-[10px] font-medium ink">Theme</p><div className="grid gap-3 sm:grid-cols-2"><ThemeOption title="Light" active={!dark} onClick={() => setDark(false)} dark={false} /><ThemeOption title="Dark" active={dark} onClick={() => setDark(true)} dark /></div></div><div className="mt-5 rounded-lg bg-[#f3f5f9] p-3 text-[10px] leading-5 muted dark:bg-[#222630]">Your theme preference is saved locally in this browser.</div></>}
      </section>
    </div>
  </div>;
}

function SettingsField({ label, value }: { label: string; value: string }) {
  return <label><span className="mb-1.5 block text-[10px] font-medium muted">{label}</span><input readOnly value={value} className="h-9 w-full rounded-lg border line soft px-3 text-[10px] ink" /></label>;
}

function PreferenceRow({ title, description, value, onChange }: { title: string; description: string; value: boolean; onChange: () => void }) {
  return <div className="flex items-center gap-4 py-4"><span className="flex-1"><b className="block text-[11px] font-medium ink">{title}</b><span className="mt-1 block text-[10px] muted">{description}</span></span><button role="switch" aria-checked={value} aria-label={title} onClick={onChange} className={`relative h-5 w-9 shrink-0 rounded-full transition ${value ? "bg-[#625bf6]" : "bg-[#c6cbd4]"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${value ? "left-[18px]" : "left-0.5"}`} /></button></div>;
}

function ThemeOption({ title, active, onClick, dark }: { title: string; active: boolean; onClick: () => void; dark: boolean }) {
  return <button onClick={onClick} className={`rounded-xl border p-3 text-left ${active ? "border-[#625bf6] ring-2 ring-[#625bf6]/15" : "line hover:border-[#c5c2ff]"}`}><span className={`mb-2 flex h-[82px] items-center gap-2 rounded-lg p-2 ${dark ? "bg-[#171a22]" : "bg-[#f3f5f9]"}`}><span className={`h-full w-1/4 rounded ${dark ? "bg-[#303440]" : "bg-white"}`} /><span className={`h-full flex-1 rounded ${dark ? "bg-[#252a35]" : "bg-white"}`} /></span><span className="text-[10px] font-medium ink">{title}</span>{active && <Check size={13} className="float-right text-[#625bf6]" />}</button>;
}

function DetailsPanel({ item, shares, ownerName, onClose, onShare }: { item: DriveItem; shares: FileShare[]; ownerName: string; onClose: () => void; onShare: () => void }) {
  return <div className="fixed inset-0 z-[60] flex justify-end bg-black/20" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <aside className="h-full w-full max-w-[360px] overflow-y-auto border-l line surface shadow-2xl">
      <header className="flex items-center justify-between border-b line px-4 py-3"><h2 className="text-[12px] font-semibold ink">File details</h2><button aria-label="Close details" onClick={onClose} className="rounded-md p-1.5 muted hover:soft"><X size={16} /></button></header>
      <div className="p-5">
        <div className="flex h-[145px] items-center justify-center rounded-xl soft"><FileIcon kind={item.kind} size={38} /></div>
        <h3 className="mt-4 break-words text-[13px] font-semibold ink">{item.name}</h3><p className="mt-1 text-[10px] muted">{item.kind.toUpperCase()} · {item.kind === "folder" ? "Folder" : formatBytes(item.size)}</p>
        <button onClick={onShare} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#625bf6] py-2.5 text-[11px] font-semibold text-white"><UsersRound size={14} /> Share</button>
        <div className="mt-5 border-t line pt-4"><h4 className="mb-3 text-[10px] font-semibold ink">File information</h4><DetailRow label="Owner" value={item.owner === ownerName ? "You" : item.owner} /><DetailRow label="Modified" value={formatDate(item.modifiedAt)} /><DetailRow label="Created" value={formatDate(item.modifiedAt)} /><DetailRow label="Location" value={item.parentId ? "Folder" : "My Drive"} /><DetailRow label="Sharing" value={item.shared ? `${shares.length || 1} people` : "Private"} /></div>
        {shares.length > 0 && <div className="mt-4 border-t line pt-4"><h4 className="mb-3 text-[10px] font-semibold ink">People with access</h4>{shares.map((share) => <div key={share.email} className="flex items-center gap-2 py-1.5"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#e8d8ff] text-[8px] font-semibold text-[#6744a4]">{share.initials}</span><span className="min-w-0 flex-1 truncate text-[10px] ink">{share.name}</span><span className="text-[9px] muted">{share.permission}</span></div>)}</div>}
      </div>
    </aside>
  </div>;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3 py-1.5 text-[10px]"><span className="muted">{label}</span><span className="text-right font-medium ink">{value}</span></div>;
}
