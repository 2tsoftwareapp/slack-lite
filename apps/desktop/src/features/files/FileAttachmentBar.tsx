import { Download } from "lucide-react";
import { tauriApi } from "@/services/tauri";

interface FileAttachmentBarProps {
  workspaceId: string;
  fileUrl: string;
  fileName: string;
}

export function FileAttachmentBar({ workspaceId, fileUrl, fileName }: FileAttachmentBarProps) {
  const handleDownload = async () => {
    await tauriApi.downloadFile(workspaceId, fileUrl, fileName);
  };

  return (
    <button
      type="button"
      onClick={() => void handleDownload()}
      className="inline-flex items-center gap-1.5 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
    >
      <Download className="h-3.5 w-3.5" />
      <span className="truncate">{fileName}</span>
    </button>
  );
}
