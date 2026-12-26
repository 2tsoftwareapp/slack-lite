import { useEffect, useState } from "react";
import { Bookmark, Download, ExternalLink, Eye, FileText, Loader2, Pin, Trash2 } from "lucide-react";
import { formatFileSize, formatSlackDate, formatSlackTs } from "@/components/ui";
import { openExternalUrl } from "@/lib/externalLink";
import { classifyFileKind } from "@/features/files/fileKind";
import { FileKindIcon } from "@/features/files/FileKindIcon";
import { FilePreviewModal } from "@/features/files/FilePreviewModal";
import { tauriApi } from "@/services/tauri";
import type { ChannelBookmark, ChannelPin, MessageFile, WorkspaceFileItem } from "@/types";
import type { ChannelSubTab } from "./ChannelSubTabs";
import { SlackMessageText } from "./SlackMessageText";

interface ChannelSubTabViewsProps {
  workspaceId: string;
  channelId: string;
  activeTab: Exclude<ChannelSubTab, "messages">;
  onJumpToMessage: (ts: string) => void;
}

export function ChannelSubTabViews({
  workspaceId,
  channelId,
  activeTab,
  onJumpToMessage,
}: ChannelSubTabViewsProps) {
  const [loading, setLoading] = useState(true);
  const [pins, setPins] = useState<ChannelPin[]>([]);
  const [bookmarks, setBookmarks] = useState<ChannelBookmark[]>([]);
  const [files, setFiles] = useState<WorkspaceFileItem[]>([]);
  const [previewFile, setPreviewFile] = useState<MessageFile | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const load = async () => {
      try {
        if (activeTab === "pins") {
          const data = await tauriApi.listPins(workspaceId, channelId);
          if (!cancelled) setPins(data);
        } else if (activeTab === "bookmarks") {
          const data = await tauriApi.listBookmarks(workspaceId, channelId);
          if (!cancelled) setBookmarks(data);
        } else {
          const data = await tauriApi.listChannelFiles(workspaceId, channelId);
          if (!cancelled) setFiles(data);
        }
      } catch {
        // Best-effort sub-tab loading.
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [activeTab, channelId, workspaceId]);

  const handleUnpin = async (ts: string) => {
    try {
      await tauriApi.removePin(workspaceId, channelId, ts);
      setPins((prev) => prev.filter((p) => p.message.ts !== ts));
    } catch {
      // Ignore unpin errors.
    }
  };

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading {activeTab}...
      </div>
    );
  }

  if (activeTab === "pins") {
    return (
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {pins.length === 0 ? (
          <EmptySubTab icon={Pin} label="No pinned messages in this conversation yet." />
        ) : (
          <div className="mx-auto max-w-3xl space-y-3">
            {pins.map((pin) => (
              <div
                key={pin.message.ts}
                className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3.5"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[var(--sl-text-primary)]">
                      {pin.message.userName || pin.message.userId || "Unknown"}
                    </span>
                    <span className="text-[11px] text-[var(--sl-text-muted)]">
                      {formatSlackDate(pin.message.ts)} · {formatSlackTs(pin.message.ts)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onJumpToMessage(pin.message.ts)}
                      className="rounded px-2 py-0.5 text-[11px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
                    >
                      Jump
                    </button>
                    <button
                      type="button"
                      title="Unpin message"
                      onClick={() => void handleUnpin(pin.message.ts)}
                      className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <SlackMessageText text={pin.message.text} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === "bookmarks") {
    return (
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {bookmarks.length === 0 ? (
          <EmptySubTab icon={Bookmark} label="No bookmarks in this channel yet." />
        ) : (
          <div className="mx-auto max-w-3xl space-y-2">
            {bookmarks.map((bm) => (
              <a
                key={bm.id}
                href={bm.link}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  e.preventDefault();
                  void openExternalUrl(bm.link);
                }}
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3.5 py-2.5 hover:bg-[var(--sl-canvas-hover)]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {bm.iconUrl ? (
                    <img src={bm.iconUrl} alt="" className="h-4 w-4 shrink-0 rounded" />
                  ) : (
                    <Bookmark className="h-4 w-4 shrink-0 text-[var(--sl-link)]" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--sl-text-primary)]">
                      {bm.title}
                    </p>
                    <p className="truncate text-[11px] text-[var(--sl-text-muted)]">{bm.link}</p>
                  </div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
              </a>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-6 py-4">
      {files.length === 0 ? (
        <EmptySubTab icon={FileText} label="No cached files in this conversation yet." />
      ) : (
        <div className="mx-auto max-w-3xl space-y-2">
          {files.map((item) => (
            <div
              key={`${item.messageTs}-${item.file.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3.5 py-2.5 transition-colors hover:border-[var(--sl-link)]/60"
            >
              <button
                type="button"
                onClick={() => setPreviewFile(item.file)}
                title={`Preview ${item.file.name}`}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <FileKindIcon kind={classifyFileKind(item.file)} className="h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--sl-text-primary)]">
                    {item.file.title || item.file.name}
                  </p>
                  <p className="truncate text-[11px] text-[var(--sl-text-muted)]">
                    {item.userName || "Unknown"} · {formatSlackDate(item.messageTs)}
                    {item.file.size ? ` · ${formatFileSize(item.file.size)}` : ""}
                  </p>
                </div>
              </button>
              <div className="flex shrink-0 items-center gap-1.5">
                {(item.file.urlPrivate || item.file.textPreview) && (
                  <button
                    type="button"
                    onClick={() => setPreviewFile(item.file)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
                  >
                    <Eye className="h-3 w-3" />
                    Preview
                  </button>
                )}
                {item.file.urlPrivate && (
                  <button
                    type="button"
                    onClick={() =>
                      void tauriApi
                        .downloadFile(workspaceId, item.file.urlPrivate!, item.file.name)
                        .then((saved) => tauriApi.revealInFileManager(saved.path))
                        .catch(() => {})
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
                  >
                    <Download className="h-3 w-3" />
                    Download
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {previewFile && (
        <FilePreviewModal
          workspaceId={workspaceId}
          file={previewFile}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
}

function EmptySubTab({ icon: Icon, label }: { icon: typeof Pin; label: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center text-xs text-[var(--sl-text-muted)]">
      <Icon className="mb-2 h-6 w-6 opacity-60" />
      <p>{label}</p>
    </div>
  );
}
