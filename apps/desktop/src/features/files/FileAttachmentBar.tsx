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
      className="inline-flex items-center gap-1.5 rounded border border-[#2E3540] bg-[#16191D] px-2.5 py-1 text-xs text-[#CFD5DD] hover:bg-[#232931]"
    >
      <Download className="h-3.5 w-3.5" />
      <span className="truncate">{fileName}</span>
    </button>
  );
}
