"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Cloud, Download, FileQuestion, LoaderCircle } from "lucide-react";
import { FileIcon } from "@/components/file-icon";
import { formatBytes, formatDate } from "@/lib/format";
import type { FileKind } from "@/lib/types";
import { apiClient, isBackendConfigured, type PublicShareItem } from "@/services/api-client";

const fileKinds: FileKind[] = ["folder", "pdf", "doc", "sheet", "image", "video", "zip", "text"];

export function PublicSharePage({ token }: { token: string }) {
  const [item, setItem] = useState<PublicShareItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!isBackendConfigured) {
      setError("This share link needs a CloudVault API URL. Configure NEXT_PUBLIC_API_URL and try again.");
      setLoading(false);
      return () => { active = false; };
    }
    void apiClient.files.getPublicShare(token).then((result) => {
      if (active) setItem(result);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "This share link could not be opened.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [token]);

  const download = async () => {
    if (!item) return;
    setDownloading(true);
    setError("");
    try {
      await apiClient.files.downloadPublicShare(token);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The file could not be downloaded.");
      setDownloading(false);
    }
  };

  const kindName = item?.kind.toLowerCase();
  const kind = fileKinds.find((candidate) => candidate === kindName);
  const isFolder = kind === "folder";

  return <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-4 py-10 dark:bg-[#11141b]">
    <section className="w-full max-w-[500px] overflow-hidden rounded-2xl border line surface shadow-panel">
      <header className="flex items-center gap-2.5 border-b line px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#625bf6] text-white"><Cloud size={19} /></span>
        <span className="text-[14px] font-semibold ink">CloudVault</span>
        <span className="ml-auto text-[10px] muted">Shared item</span>
      </header>
      <div className="p-6 sm:p-8">
        {loading ? <div role="status" className="flex min-h-[220px] flex-col items-center justify-center gap-3 text-[11px] muted"><LoaderCircle size={21} className="animate-spin text-[#625bf6]" />Opening secure share…</div>
          : item ? <>
            <div className="flex h-[150px] items-center justify-center rounded-xl soft">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl surface shadow-panel">{kind ? <FileIcon kind={kind} size={34} /> : <FileQuestion size={32} className="muted" />}</span>
            </div>
            <h1 className="mt-5 break-words text-[18px] font-semibold tracking-[-.4px] ink">{item.name}</h1>
            <p className="mt-1 text-[11px] muted">{kind ? kind.toUpperCase() : item.kind} {isFolder ? "folder" : `· ${formatBytes(item.size)}`}</p>
            <div className="mt-5 space-y-2 border-t line pt-4 text-[10px]">
              <p className="flex items-center justify-between gap-3"><span className="muted">Shared by</span><span className="font-medium ink">{item.owner}</span></p>
              <p className="flex items-center justify-between gap-3"><span className="muted">Last modified</span><span className="font-medium ink">{formatDate(item.modifiedAt)}</span></p>
              {item.expiresAt && <p className="flex items-center justify-between gap-3"><span className="flex items-center gap-1.5 muted"><CalendarDays size={12} />Link expires</span><span className="font-medium ink">{formatDate(item.expiresAt)}</span></p>}
            </div>
            {isFolder ? <p className="mt-5 rounded-lg soft px-3 py-2.5 text-[10px] leading-5 muted">Public folder browsing is not available yet. Ask the owner to share the files individually.</p>
              : <button onClick={() => { void download(); }} disabled={downloading} className="mt-6 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#625bf6] text-[11px] font-semibold text-white hover:bg-[#554de5] disabled:opacity-60">{downloading ? <LoaderCircle size={15} className="animate-spin" /> : <Download size={15} />}{downloading ? "Preparing download…" : "Download file"}</button>}
          </> : <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#fff1f1] text-[#c33d3d] dark:bg-[#3b2528]"><FileQuestion size={22} /></span>
            <h1 className="mt-4 text-[14px] font-semibold ink">This share is unavailable</h1>
          </div>}
        {error && <p role="alert" className="mt-4 rounded-lg bg-[#fff1f1] px-3 py-2 text-[10px] leading-5 text-[#b23c3c] dark:bg-[#3b2528] dark:text-[#ffaaaa]">{error}</p>}
      </div>
    </section>
  </main>;
}
