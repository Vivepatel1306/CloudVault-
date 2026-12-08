"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Upload,
  CloudUpload,
  File as FileGlyph,
  Check,
  AlertCircle,
  Link2,
  Copy,
  Mail,
  ChevronDown,
  UsersRound,
  CalendarDays,
  HardDrive,
  Download,
  Share2,
  LoaderCircle,
} from "lucide-react";
import type { DriveItem, FileShare, UploadTask } from "@/lib/types";
import { formatBytes, formatDate } from "@/lib/format";
import { FileIcon } from "./file-icon";

export function ModalFrame({
  title,
  children,
  onClose,
  width = "max-w-lg",
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  width?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#111827]/45 p-3 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[92vh] w-full ${width} overflow-y-auto rounded-2xl border line surface shadow-2xl`}
      >
        <header className="flex items-center justify-between border-b line px-5 py-4">
          <h2 className="text-[14px] font-semibold ink">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1.5 muted hover:soft"
          >
            <X size={17} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function RenameDialog({
  item,
  onClose,
  onRename,
}: {
  item: DriveItem;
  onClose: () => void;
  onRename: (name: string) => void;
}) {
  const [name, setName] = useState(item.name);
  return (
    <ModalFrame title="Rename" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim() && name.trim() !== item.name) onRename(name.trim());
          else onClose();
        }}
        className="p-5"
      >
        <label
          htmlFor="rename-item"
          className="mb-1.5 block text-[11px] font-medium ink"
        >
          New name
        </label>
        <input
          id="rename-item"
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="h-10 w-full rounded-lg border line surface px-3 text-[12px] outline-none focus:border-[#aaa5ff] ink"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border line px-3.5 py-2 text-[11px] font-semibold ink hover:soft"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="rounded-lg bg-[#625bf6] px-3.5 py-2 text-[11px] font-semibold text-white disabled:opacity-50"
          >
            Save changes
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function MoveDialog({
  item,
  folders,
  onClose,
  onMove,
}: {
  item: DriveItem;
  folders: DriveItem[];
  onClose: () => void;
  onMove: (folderId: string | null) => void;
}) {
  const [target, setTarget] = useState<string | null>(item.parentId);
  const destinations = folders.filter((folder) => {
    if (folder.id === item.id) return false;
    let parentId = folder.parentId;
    while (parentId) {
      if (parentId === item.id) return false;
      parentId =
        folders.find((entry) => entry.id === parentId)?.parentId ?? null;
    }
    return true;
  });
  return (
    <ModalFrame title={`Move “${item.name}”`} onClose={onClose}>
      <div className="p-5">
        <p className="mb-3 text-[11px] muted">Choose a destination folder.</p>
        <div className="max-h-64 space-y-1 overflow-y-auto">
          <button
            onClick={() => setTarget(null)}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[11px] ${target === null ? "bg-[#f0efff] text-[#554de5] dark:bg-[#302d4e]" : "ink hover:soft"}`}
          >
            <HardDrive size={16} /> My Drive{" "}
            {target === null && <Check size={14} className="ml-auto" />}
          </button>
          {destinations.map((folder) => (
            <button
              key={folder.id}
              onClick={() => setTarget(folder.id)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[11px] ${target === folder.id ? "bg-[#f0efff] text-[#554de5] dark:bg-[#302d4e]" : "ink hover:soft"}`}
            >
              <FileIcon kind="folder" size={16} />
              {folder.name}
              {target === folder.id && <Check size={14} className="ml-auto" />}
            </button>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg border line px-3.5 py-2 text-[11px] font-semibold ink hover:soft"
          >
            Cancel
          </button>
          <button
            onClick={() => onMove(target)}
            className="rounded-lg bg-[#625bf6] px-3.5 py-2 text-[11px] font-semibold text-white"
          >
            Move
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function ConfirmationDialog({
  title,
  message,
  confirmLabel,
  danger = false,
  onClose,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalFrame title={title} onClose={onClose}>
      <div className="p-5">
        <p className="text-[12px] leading-5 muted">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg border line px-3.5 py-2 text-[11px] font-semibold ink hover:soft"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`rounded-lg px-3.5 py-2 text-[11px] font-semibold text-white ${danger ? "bg-[#d84a4a] hover:bg-[#c43d3d]" : "bg-[#625bf6]"}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function UploadDialog({
  tasks,
  onClose,
  onUpload,
  backendConnected,
}: {
  tasks: UploadTask[];
  onClose: () => void;
  onUpload: (files: File[]) => void;
  backendConnected: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const acceptFiles = (files: File[]) => {
    if (!files.length) return;
    setError("");
    onUpload(files);
  };
  return (
    <ModalFrame title="Upload files" onClose={onClose}>
      <div className="p-5">
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            acceptFiles(Array.from(event.dataTransfer.files));
          }}
          className={`flex min-h-[168px] flex-col items-center justify-center rounded-xl border border-dashed px-4 text-center ${dragging ? "border-[#625bf6] bg-[#f7f6ff] dark:bg-[#28263d]" : "line soft"}`}
        >
          <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#eeedff] text-[#625bf6] dark:bg-[#302d4e]">
            <CloudUpload size={20} />
          </span>
          <p className="text-[12px] font-semibold ink">
            Drop files here to upload
          </p>
          <p className="mt-1 text-[10px] muted">
            or choose files from your device
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(event) => {
              acceptFiles(Array.from(event.target.files ?? []));
              event.currentTarget.value = "";
            }}
          />
          <button
            onClick={() => inputRef.current?.click()}
            className="mt-3 rounded-lg border line surface px-3 py-1.5 text-[10px] font-semibold ink hover:soft"
          >
            Browse files
          </button>
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#f3f5f9] px-3 py-2.5 dark:bg-[#222630]">
          <AlertCircle size={14} className="mt-0.5 shrink-0 text-[#667085]" />
          <p className="text-[10px] leading-4 muted">
            <b className="font-semibold ink">
              {backendConnected ? "Cloud upload." : "Local simulation."}
            </b>{" "}
            {backendConnected
              ? "Files are transferred directly to the configured S3 bucket using a short-lived signed URL."
              : "Files are added to this browser’s demo workspace only. No cloud or AWS upload occurs."}
          </p>
        </div>
        {error && <p className="mt-2 text-[10px] text-[#d84a4a]">{error}</p>}
        {tasks.length > 0 && (
          <div className="mt-4">
            <div className="mb-2 flex justify-between">
              <span className="text-[11px] font-semibold ink">
                Upload queue
              </span>
              <span className="text-[10px] muted">{tasks.length} items</span>
            </div>
            <div className="max-h-[180px] space-y-2 overflow-y-auto">
              {tasks
                .slice(-6)
                .reverse()
                .map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-2.5 rounded-lg border line p-2.5"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-md soft">
                      <FileGlyph size={16} className="muted" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[10px] font-medium ink">
                          {task.name}
                        </span>
                        <span className="shrink-0 text-[9px] muted">
                          {task.status === "complete"
                            ? "Complete"
                            : task.status === "error"
                              ? "Failed"
                              : `${task.progress}%`}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full soft">
                        <div
                          className={`h-full rounded-full ${task.status === "error" ? "bg-[#d84a4a]" : "bg-[#625bf6]"}`}
                          style={{ width: `${task.progress}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[9px] muted">
                        {formatBytes(task.size)}
                      </p>
                    </div>
                    {task.status === "complete" && (
                      <Check size={14} className="text-[#2b9c68]" />
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}
        <div className="mt-5 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg bg-[#625bf6] px-4 py-2 text-[11px] font-semibold text-white"
          >
            {tasks.some((task) => task.status === "uploading")
              ? "Uploading…"
              : "Done"}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function ShareDialog({
  item,
  shares,
  link,
  onClose,
  onAddShare,
  onPermissionChange,
  onToggleLink,
  onToast,
  backendConnected,
}: {
  item: DriveItem;
  shares: FileShare[];
  onClose: () => void;
  link: {
    id: string;
    expiresAt: string | null;
    createdAt: string;
    url?: string;
  } | null;
  onAddShare: (email: string, permission: FileShare["permission"]) => void;
  onPermissionChange: (
    email: string,
    permission: FileShare["permission"],
  ) => void;
  onToggleLink: (enabled: boolean, expiration: string) => Promise<boolean>;
  onToast: (message: string) => void;
  backendConnected: boolean;
}) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] =
    useState<FileShare["permission"]>("Viewer");
  const [linkEnabled, setLinkEnabled] = useState(
    backendConnected ? Boolean(link) : false,
  );
  const [expiration, setExpiration] = useState("Never");
  const [linkBusy, setLinkBusy] = useState(false);
  const collaborators = shares.filter((share) => share.fileId === item.id);
  useEffect(() => {
    setLinkEnabled(backendConnected ? Boolean(link) : false);
    if (link?.expiresAt) {
      const daysRemaining = Math.ceil(
        (new Date(link.expiresAt).getTime() - Date.now()) / 86_400_000,
      );
      setExpiration(
        daysRemaining <= 7
          ? "7 days"
          : daysRemaining <= 30
            ? "30 days"
            : "90 days",
      );
    } else {
      setExpiration("Never");
    }
  }, [link?.id, item.id, backendConnected]);
  const copyLink = async () => {
    if (!backendConnected) {
      onToast(
        "Public share links require a configured backend. No link was created in demo mode.",
      );
      return;
    }
    const url = link?.url;
    if (!url) {
      onToast(
        "This active link was created in another browser session. Turn link access off and on to generate a new copyable link.",
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      onToast(
        backendConnected
          ? "Share link copied to clipboard"
          : "Demo link copied to clipboard",
      );
    } catch {
      onToast(`${backendConnected ? "Share link" : "Demo share link"}: ${url}`);
    }
  };
  const toggleLink = async () => {
    if (!backendConnected) {
      const next = !linkEnabled;
      setLinkEnabled(next);
      onToast(
        "Link access changed in the local demo only. No public link was created.",
      );
      return;
    }
    setLinkBusy(true);
    try {
      if (await onToggleLink(!linkEnabled, expiration))
        setLinkEnabled(!linkEnabled);
    } finally {
      setLinkBusy(false);
    }
  };
  return (
    <ModalFrame title="Share file" onClose={onClose}>
      <div className="p-5">
        <div className="mb-4 flex items-center gap-2.5 rounded-lg soft p-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md surface">
            <FileIcon kind={item.kind} size={17} />
          </span>
          <span className="min-w-0 flex-1 truncate text-[11px] font-semibold ink">
            {item.name}
          </span>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (email.includes("@")) {
              onAddShare(email.trim(), permission);
              setEmail("");
            } else onToast("Enter a valid email address");
          }}
          className="flex gap-2"
        >
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border line px-3">
            <Mail size={15} className="muted" />
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Add people by email"
              type="email"
              className="min-w-0 flex-1 bg-transparent text-[11px] outline-none ink"
            />
          </label>
          <select
            value={permission}
            onChange={(event) =>
              setPermission(event.target.value as FileShare["permission"])
            }
            aria-label="New collaborator permission"
            className="h-10 rounded-lg border line surface px-2 text-[10px] ink"
          >
            <option>Viewer</option>
            <option>Editor</option>
          </select>
          <button className="rounded-lg bg-[#625bf6] px-3 text-[11px] font-semibold text-white">
            Invite
          </button>
        </form>
        <div className="mt-5">
          <h3 className="mb-2 text-[11px] font-semibold ink">
            People with access{" "}
            <span className="font-normal muted">({collaborators.length})</span>
          </h3>
          {collaborators.length ? (
            <div className="space-y-1">
              {collaborators.map((share) => (
                <div
                  key={share.email}
                  className="flex items-center gap-2.5 rounded-lg px-1 py-2"
                >
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[9px] font-semibold text-[#6744a4]"
                    style={{ background: share.color }}
                  >
                    {share.initials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-medium ink">
                      {share.name}
                    </span>
                    <span className="block truncate text-[9px] muted">
                      {share.email}
                    </span>
                  </span>
                  <select
                    aria-label={`Permission for ${share.name}`}
                    value={share.permission}
                    onChange={(event) =>
                      onPermissionChange(
                        share.email,
                        event.target.value as FileShare["permission"],
                      )
                    }
                    className="max-w-[84px] bg-transparent text-[10px] muted outline-none"
                  >
                    <option>Viewer</option>
                    <option>Editor</option>
                  </select>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-lg soft px-3 py-3 text-[10px] muted">
              Only you have access. Invite someone to collaborate.
            </p>
          )}
        </div>
        <div className="mt-5 border-t line pt-4">
          <h3 className="mb-2 text-[11px] font-semibold ink">General access</h3>
          <div className="flex items-center gap-2.5 rounded-lg p-2 hover:soft">
            <span className="flex h-8 w-8 items-center justify-center rounded-full soft">
              <Link2 size={15} className="muted" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-medium ink">
                {linkEnabled
                  ? backendConnected
                    ? "Anyone with the link"
                    : "Link access (demo)"
                  : "Restricted"}
              </span>
              <span className="block text-[9px] muted">
                {linkEnabled
                  ? backendConnected
                    ? "Anyone with the link can view"
                    : "Local setting only; no public link exists"
                  : "Only people added can access"}
              </span>
            </span>
            <button
              role="switch"
              aria-checked={linkEnabled}
              aria-label="Enable link sharing"
              disabled={linkBusy}
              onClick={() => {
                void toggleLink();
              }}
              className={`relative h-5 w-9 rounded-full transition disabled:opacity-50 ${linkEnabled ? "bg-[#625bf6]" : "bg-[#c6cbd4]"}`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${linkEnabled ? "left-[18px]" : "left-0.5"}`}
              />
            </button>
          </div>
          {linkEnabled && (
            <div className="ml-10 mt-2 flex flex-wrap items-center gap-2">
              <select
                value={expiration}
                disabled={backendConnected && Boolean(link)}
                onChange={(event) => setExpiration(event.target.value)}
                aria-label="Link expiration"
                className="h-8 rounded-md border line surface px-2 text-[10px] ink disabled:opacity-60"
              >
                <option>Never</option>
                <option>7 days</option>
                <option>30 days</option>
                <option>90 days</option>
              </select>
              <span className="flex items-center gap-1 text-[9px] muted">
                <CalendarDays size={12} /> Expires: {expiration}
              </span>
            </div>
          )}
        </div>
        <div className="mt-5 flex justify-between gap-2">
          <button
            onClick={() => {
              void copyLink();
            }}
            disabled={!linkEnabled || !backendConnected}
            className="flex items-center gap-1.5 rounded-lg border line px-3 py-2 text-[10px] font-semibold ink hover:soft disabled:opacity-40"
          >
            <Copy size={13} /> Copy link
          </button>
          <button
            onClick={onClose}
            className="rounded-lg bg-[#625bf6] px-4 py-2 text-[10px] font-semibold text-white"
          >
            Done
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function FilePreviewDialog({
  item,
  previewUrl,
  loading,
  backendConnected,
  onClose,
  onDownload,
  onShare,
}: {
  item: DriveItem;
  previewUrl: string | null;
  loading: boolean;
  backendConnected: boolean;
  onClose: () => void;
  onDownload: () => void;
  onShare: () => void;
}) {
  return (
    <ModalFrame title="Preview" onClose={onClose} width="max-w-4xl">
      <div className="flex flex-wrap items-center gap-3 border-b line px-5 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg soft">
          <FileIcon kind={item.kind} size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-semibold ink">{item.name}</p>
          <p className="text-[9px] muted">
            {item.kind.toUpperCase()} · {formatBytes(item.size)} · Modified{" "}
            {formatDate(item.modifiedAt)}
          </p>
        </div>
        <button
          onClick={onShare}
          className="flex items-center gap-1.5 rounded-lg border line px-3 py-2 text-[10px] font-semibold ink hover:soft"
        >
          <Share2 size={14} /> Share
        </button>
        <button
          onClick={onDownload}
          className="flex items-center gap-1.5 rounded-lg bg-[#625bf6] px-3 py-2 text-[10px] font-semibold text-white"
        >
          <Download size={14} /> Download
        </button>
      </div>
      <div className="flex min-h-[360px] items-center justify-center bg-[#f2f3f6] p-5 dark:bg-[#11141b] sm:min-h-[470px]">
        {loading ? (
          <div
            role="status"
            className="flex items-center gap-2 text-[11px] muted"
          >
            <LoaderCircle size={16} className="animate-spin" />
            Loading preview…
          </div>
        ) : backendConnected && previewUrl && item.kind === "image" ? (
          <img
            src={previewUrl}
            alt={item.name}
            className="max-h-[70vh] max-w-full rounded-lg object-contain shadow-lg"
          />
        ) : backendConnected &&
          previewUrl &&
          (item.kind === "pdf" || item.kind === "text") ? (
          <iframe
            src={previewUrl}
            title={`Preview of ${item.name}`}
            className="h-[70vh] w-full rounded-lg border line surface"
          />
        ) : backendConnected && previewUrl && item.kind === "video" ? (
          <video
            src={previewUrl}
            controls
            preload="metadata"
            className="max-h-[70vh] max-w-full rounded-lg bg-black"
          />
        ) : backendConnected ? (
          <div className="max-w-[350px] rounded-xl border line surface p-7 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl soft">
              <FileIcon kind={item.kind} size={24} />
            </span>
            <h3 className="mt-3 text-[12px] font-semibold ink">
              Preview isn’t available
            </h3>
            <p className="mt-1 text-[10px] leading-5 muted">
              This file type can’t be previewed in the browser. Download it to
              view the original file.
            </p>
          </div>
        ) : item.kind === "image" ? (
          <div className="flex h-[280px] w-full max-w-[650px] items-center justify-center rounded-xl bg-gradient-to-br from-[#d7e4ff] via-[#f2d9e8] to-[#f8e6d2] shadow-lg dark:from-[#292f49] dark:via-[#3c2d42] dark:to-[#423831]">
            <FileIcon kind="image" size={44} />
          </div>
        ) : item.kind === "pdf" ||
          item.kind === "doc" ||
          item.kind === "text" ? (
          <article className="min-h-[320px] w-full max-w-[560px] rounded-lg border line surface p-8 shadow-lg sm:p-12">
            <div className="mb-6 h-2 w-14 rounded-full bg-[#625bf6]" />
            <h3 className="text-xl font-semibold tracking-tight ink">
              {item.name.replace(/\.[^.]+$/, "")}
            </h3>
            <p className="mt-2 text-[10px] muted">
              CloudVault document preview
            </p>
            <div className="my-7 h-px bg-[#e8ebf0] dark:bg-[#2b303c]" />
            <p className="text-[12px] leading-6 muted">
              {item.description ??
                "This preview is a local demonstration. Connect a storage provider to render the original document."}
            </p>
            <div className="mt-7 space-y-2">
              <div className="h-2 w-full rounded-full soft" />
              <div className="h-2 w-[92%] rounded-full soft" />
              <div className="h-2 w-[84%] rounded-full soft" />
              <div className="h-2 w-[65%] rounded-full soft" />
            </div>
          </article>
        ) : item.kind === "video" ? (
          <div className="flex aspect-video w-full max-w-[620px] items-center justify-center rounṣded-xl bg-[#20242e] text-white">
            <div className="text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/15">
                <FileIcon kind="video" size={23} />
              </span>
              <p className="mt-3 text-[11px] text-white/75">
                Video preview · sample only
              </p>
            </div>
          </div>
        ) : (
          <div className="max-w-[350px] rounded-xl border line surface p-7 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl soft">
              <FileIcon kind={item.kind} size={24} />
            </span>
            <h3 className="mt-3 text-[12px] font-semibold ink">
              Preview isn’t available
            </h3>
            <p className="mt-1 text-[10px] leading-5 muted">
              This file type can’t be previewed here. You can still download it
              to your device.
            </p>
          </div>
        )}
      </div>
    </ModalFrame>
  );
}
