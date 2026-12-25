import { AlertCircle, Check, Download, Loader2 } from "lucide-react";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { tauriApi } from "@/services/tauri";

interface FileAttachmentBarProps {
  workspaceId: string;
  fileUrl: string;
  fileName: string;
}

export function FileAttachmentBar({ workspaceId, fileUrl, fileName }: FileAttachmentBarProps) {
  const download = useAsyncAction({
    key: `file:bar:${fileUrl}`,
    mode: "drop",
    timeoutMs: 60_000,
    task: () => tauriApi.downloadFile(workspaceId, fileUrl, fileName),
  });

  return (
    <button
      type="button"
      disabled={download.loading}
      title={
        download.error
          ? `Download failed: ${download.error.message}`
          : download.data
            ? `Saved to ${download.data.path}`
            : `Download ${fileName}`
      }
      onClick={() => void download.run()}
      className="inline-flex items-center gap-1.5 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
    >
      {download.loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : download.error ? (
        <AlertCircle className="h-3.5 w-3.5 text-[var(--sl-danger-text)]" />
      ) : download.done ? (
        <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
      ) : (
        <Download className="h-3.5 w-3.5" />
      )}
      <span className="truncate">{fileName}</span>
    </button>
  );
}
