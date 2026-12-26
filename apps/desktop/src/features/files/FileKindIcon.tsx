import {
  FileAudio,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FileType,
  FileVideo,
  Globe,
  Image as ImageIcon,
  Presentation,
} from "lucide-react";
import type { PreviewFileKind } from "./fileKind";

interface FileKindIconProps {
  kind: PreviewFileKind;
  className?: string;
}

export function FileKindIcon({ kind, className = "h-5 w-5 shrink-0" }: FileKindIconProps) {
  switch (kind) {
    case "image":
      return <ImageIcon className={`${className} text-[var(--sl-link)]`} />;
    case "pdf":
      return <FileText className={`${className} text-[var(--sl-danger-text)]`} />;
    case "word":
      return <FileType className={`${className} text-[var(--sl-link)]`} />;
    case "spreadsheet":
      return <FileSpreadsheet className={`${className} text-[var(--sl-presence-online)]`} />;
    case "pptx":
      return <Presentation className={`${className} text-[var(--sl-presence-warn)]`} />;
    case "html":
      return <Globe className={`${className} text-[var(--sl-link)]`} />;
    case "audio":
      return <FileAudio className={`${className} text-[var(--sl-link)]`} />;
    case "video":
      return <FileVideo className={`${className} text-[var(--sl-link)]`} />;
    case "markdown":
    case "text":
      return <FileCode2 className={`${className} text-[var(--sl-text-secondary)]`} />;
    default:
      return <FileText className={`${className} text-[var(--sl-text-muted)]`} />;
  }
}
