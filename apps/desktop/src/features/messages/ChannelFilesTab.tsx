import { useMutation } from "@tanstack/react-query";
import { Download, Eye, FileText } from "lucide-react";
import { useState } from "react";
import { formatFileSize, formatSlackDate } from "@/components/ui";
import { FileKindIcon } from "@/features/files/FileKindIcon";
import { FilePreviewModal } from "@/features/files/FilePreviewModal";
import { classifyFileKind } from "@/features/files/fileKind";
import { normalizeCommandError, tauriApi } from "@/services/tauri";
import type { MessageFile, WorkspaceFileItem } from "@/types";

export function ChannelFilesTab({
  workspaceId,
  files,
}: {
  workspaceId: string;
  files: WorkspaceFileItem[];
}) {
  const [previewFile, setPreviewFile] = useState<MessageFile | null>(null);
  const download = useMutation({
    mutationFn: async ({ url, name }: { url: string; name: string }) => {
      const saved = await tauriApi.downloadFile(workspaceId, url, name);
      await tauriApi.revealInFileManager(saved.path);
    },
  });
  return (
    <div className="flex-1 overflow-y-auto px-6 py-4">
      {download.error && (
        <p role="alert" className="mb-2 text-xs text-[var(--sl-danger-text)]">
          {normalizeCommandError(download.error).message}
        </p>
      )}
      {files.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-xs text-[var(--sl-text-muted)]">
          <FileText className="mb-2 h-6 w-6 opacity-60" />
          <p>No cached files in this conversation yet.</p>
        </div>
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
                    disabled={download.isPending}
                    onClick={() => {
                      if (item.file.urlPrivate) {
                        download.mutate({ url: item.file.urlPrivate, name: item.file.name });
                      }
                    }}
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
          files={files.map((item) => item.file)}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
}
