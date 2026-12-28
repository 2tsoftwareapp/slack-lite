import { skipToken, useQuery } from "@tanstack/react-query";
import { Check, Download, Loader2, MessageSquare, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { formatFileSize, formatSlackDate } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { FileKindIcon } from "@/features/files/FileKindIcon";
import { FilePreviewModal } from "@/features/files/FilePreviewModal";
import { classifyFileKind } from "@/features/files/fileKind";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { queryKeys } from "@/lib/queryClient";
import { normalizeText } from "@/lib/searchHits";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { MessageFile } from "@/types";

const WORKSPACE_FILE_LIMIT = 120;

export function FilesView() {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const conversations = useAppStore((s) => s.conversations);
  const openSearchHit = useAppStore((s) => s.openSearchHit);

  const [filter, setFilter] = useState("");
  const [savedIds, setSavedIds] = useState<Record<string, string>>({});
  const [previewFile, setPreviewFile] = useState<MessageFile | null>(null);

  const filesQuery = useQuery({
    queryKey: [...queryKeys.workspaceFiles(activeWorkspaceId ?? ""), WORKSPACE_FILE_LIMIT],
    queryFn: activeWorkspaceId
      ? () => tauriApi.listWorkspaceFiles(activeWorkspaceId, WORKSPACE_FILE_LIMIT)
      : skipToken,
  });

  const downloadReq = useAsyncAction({
    key: "sidebar:file-download",
    mode: "drop",
    timeoutMs: 60_000,
    task: async (args: { wsId: string; id: string; url: string; name: string }) => {
      const saved = await tauriApi.downloadFile(args.wsId, args.url, args.name);
      setSavedIds((prev) => ({ ...prev, [args.id]: saved.path }));
      void tauriApi.revealInFileManager(saved.path);
      return saved;
    },
  });

  const channelsById = useMemo(() => new Map(conversations.map((c) => [c.id, c])), [conversations]);
  const q = normalizeText(filter.trim());
  const items = (filesQuery.data ?? []).filter((item) => {
    if (!q) return true;
    return normalizeText(
      `${item.file.title ?? ""} ${item.file.name} ${item.userName ?? ""}`,
    ).includes(q);
  });

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[var(--sl-canvas-border)] px-6">
        <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Files</h1>
        <div className="relative w-64">
          <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter workspace files..."
            className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] py-1.5 pr-3 pl-8 text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
          />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {filesQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading workspace files...
          </div>
        ) : filesQuery.isError && !filesQuery.data ? (
          <p role="alert" className="py-16 text-center text-xs text-[var(--sl-danger-text)]">
            {filesQuery.error.message}
          </p>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
            No files found in local archive yet.
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-2">
            {items.map((item) => {
              const kind = classifyFileKind(item.file);
              const conv = channelsById.get(item.channelId);
              const saved = savedIds[item.file.id];
              return (
                <div
                  key={`${item.messageTs}-${item.file.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3 transition-colors hover:border-[var(--sl-link)]/60"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewFile(item.file)}
                    title={`Preview ${item.file.name}`}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <FileKindIcon kind={kind} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[var(--sl-text-primary)]">
                        {item.file.title || item.file.name}
                      </p>
                      <p className="truncate text-[11px] text-[var(--sl-text-muted)]">
                        {[
                          item.userName,
                          conv ? formatConversationName(conv) : null,
                          formatSlackDate(item.messageTs),
                          formatFileSize(item.file.size),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      title="Jump to message"
                      onClick={() => void openSearchHit(item.channelId, item.messageTs)}
                      className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:text-[var(--sl-link)]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                    </button>
                    {item.file.urlPrivate && activeWorkspaceId && (
                      <button
                        type="button"
                        disabled={downloadReq.loading}
                        title={
                          saved
                            ? `Saved to ${saved} — click to reveal`
                            : `Download ${item.file.name}`
                        }
                        onClick={() =>
                          saved
                            ? void tauriApi.revealInFileManager(saved)
                            : void downloadReq.run({
                                wsId: activeWorkspaceId,
                                id: item.file.id,
                                url: item.file.urlPrivate!,
                                name: item.file.name,
                              })
                        }
                        className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
                      >
                        {saved ? (
                          <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {previewFile && activeWorkspaceId && (
        <FilePreviewModal
          workspaceId={activeWorkspaceId}
          file={previewFile}
          files={items.map((item) => item.file)}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </main>
  );
}
