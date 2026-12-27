import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Hash, Loader2, MessageSquare, Pencil, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { formatFileSize, formatSlackDate } from "@/components/ui";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { MessageFile } from "@/types";
import { FileRenameForm } from "./FileRenameForm";
import { FileShareForm } from "./FileShareForm";

interface FileDetailsSidebarProps {
  workspaceId: string;
  file: MessageFile;
  onRenamed?: (newTitle: string) => void;
  onDeleted?: () => void;
}

/** Right-hand File Details & Actions pane inside `FilePreviewModal`. */
export function FileDetailsSidebar({
  workspaceId,
  file,
  onRenamed,
  onDeleted,
}: FileDetailsSidebarProps) {
  const qc = useQueryClient();
  const ownUserId = useAppStore(
    (s) => s.workspaces.find((w) => w.id === workspaceId)?.userId ?? null,
  );
  const conversations = useAppStore((s) => s.conversations);
  const [ui, setUi] = useState<{
    renaming: boolean;
    confirmDelete: boolean;
    copiedLink: boolean;
  }>({ renaming: false, confirmDelete: false, copiedLink: false });

  const detailsQuery = useQuery({
    queryKey: queryKeys.fileDetails(workspaceId, file.id),
    queryFn: () => tauriApi.getFileDetails(workspaceId, file.id),
    enabled: Boolean(workspaceId && file.id),
  });

  const info = detailsQuery.data;
  const activeTitle = info?.title || file.title || file.name;
  const isOwnFile = !info?.userId || !ownUserId || info.userId === ownUserId;

  const sharedChannels = useMemo(() => {
    if (!info?.channels.length) return [];
    const byId = new Map(conversations.map((c) => [c.id, c.name]));
    return info.channels.map((id) => ({ id, name: byId.get(id) ?? id }));
  }, [conversations, info?.channels]);

  const deleteMutation = useMutation({
    mutationFn: () => tauriApi.deleteFile(workspaceId, file.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["channelFiles"] });
      onDeleted?.();
    },
  });

  const copyPermalink = () => {
    if (!info?.permalink) return;
    void navigator.clipboard?.writeText(info.permalink).then(() => {
      setUi((p) => ({ ...p, copiedLink: true }));
      window.setTimeout(() => setUi((p) => ({ ...p, copiedLink: false })), 1500);
    });
  };

  return (
    <aside
      data-file-details-sidebar="true"
      className="flex w-72 shrink-0 flex-col gap-3.5 overflow-y-auto border-l border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4 text-xs"
    >
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
            File details
          </h3>
          {isOwnFile && !ui.renaming && (
            <button
              type="button"
              data-file-rename-btn="true"
              onClick={() => setUi((p) => ({ ...p, renaming: true }))}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <Pencil className="h-3 w-3" />
              Rename
            </button>
          )}
        </div>

        {ui.renaming ? (
          <FileRenameForm
            workspaceId={workspaceId}
            fileId={file.id}
            initialTitle={activeTitle}
            onRenamed={(next) => {
              setUi((p) => ({ ...p, renaming: false }));
              onRenamed?.(next);
            }}
            onCancel={() => setUi((p) => ({ ...p, renaming: false }))}
          />
        ) : (
          <p data-file-details-title="true" className="font-semibold text-[var(--sl-text-primary)]">
            {activeTitle}
          </p>
        )}

        <dl className="space-y-1 pt-1 text-[11px] text-[var(--sl-text-muted)]">
          {info?.userName && (
            <div className="flex justify-between gap-2">
              <dt>Uploaded by</dt>
              <dd className="truncate font-medium text-[var(--sl-text-secondary)]">
                {info.userName}
              </dd>
            </div>
          )}
          {info?.created ? (
            <div className="flex justify-between gap-2">
              <dt>Date</dt>
              <dd className="text-[var(--sl-text-secondary)]">
                {formatSlackDate(`${info.created}.000000`)}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-2">
            <dt>Size</dt>
            <dd className="text-[var(--sl-text-secondary)]">
              {formatFileSize(info?.size ?? file.size) || "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Type</dt>
            <dd className="truncate text-[var(--sl-text-secondary)]">
              {(info?.filetype ?? file.filetype)?.toUpperCase() || "FILE"}
            </dd>
          </div>
        </dl>

        {sharedChannels.length > 0 && (
          <div data-file-shared-in="true" className="flex flex-wrap items-center gap-1 pt-1">
            <span className="text-[11px] text-[var(--sl-text-muted)]">Shared in</span>
            {sharedChannels.map((ch) => (
              <span
                key={ch.id}
                className="inline-flex items-center gap-0.5 rounded bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--sl-text-secondary)]"
              >
                <Hash className="h-2.5 w-2.5" />
                {ch.name}
              </span>
            ))}
          </div>
        )}

        {info?.permalink && (
          <button
            type="button"
            onClick={copyPermalink}
            className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            {ui.copiedLink ? (
              <Check className="h-3 w-3 text-[var(--sl-presence-online)]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            {ui.copiedLink ? "Link copied" : "Copy file link"}
          </button>
        )}
      </div>

      <FileShareForm
        workspaceId={workspaceId}
        fileId={file.id}
        permalink={info?.permalink ?? null}
      />

      <div className="space-y-2 border-t border-[var(--sl-canvas-border)] pt-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
          <MessageSquare className="h-3.5 w-3.5" />
          Comments ({info?.comments.length ?? 0})
        </div>
        {detailsQuery.isLoading ? (
          <div className="flex items-center gap-1.5 py-2 text-[11px] text-[var(--sl-text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading details...
          </div>
        ) : info && info.comments.length > 0 ? (
          <div className="space-y-2">
            {info.comments.map((c) => (
              <div
                key={c.id}
                data-file-comment={c.id}
                className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-2 text-[11px]"
              >
                <p className="font-semibold text-[var(--sl-text-primary)]">
                  {c.userName || c.userId || "Member"}
                </p>
                <p className="mt-0.5 text-[var(--sl-text-secondary)]">{c.comment}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-[var(--sl-text-muted)]">No comments on this file yet.</p>
        )}
      </div>

      {isOwnFile && (
        <div className="mt-auto border-t border-[var(--sl-canvas-border)] pt-3">
          {deleteMutation.error instanceof Error && (
            <p className="mb-1.5 text-[11px] text-[var(--sl-danger-text)]">
              {deleteMutation.error.message}
            </p>
          )}
          {ui.confirmDelete ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-file-confirm-delete="true"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate()}
                className="flex-1 rounded-md bg-[var(--sl-danger-text)] px-2.5 py-1.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                Confirm delete
              </button>
              <button
                type="button"
                onClick={() => setUi((p) => ({ ...p, confirmDelete: false }))}
                className="rounded-md border border-[var(--sl-canvas-border)] px-2.5 py-1.5 text-[var(--sl-text-muted)]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-file-delete-btn="true"
              onClick={() => setUi((p) => ({ ...p, confirmDelete: true }))}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 font-medium text-[var(--sl-danger-text)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete file
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
