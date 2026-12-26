import { lazy, Suspense } from "react";
import { AlertTriangle, FileAudio, FileText, Loader2 } from "lucide-react";
import type { MessageFile } from "@/types";
import type { PreviewFileKind } from "./fileKind";

const DocxPreview = lazy(() => import("./DocxPreview").then((m) => ({ default: m.DocxPreview })));
const HtmlPreview = lazy(() => import("./HtmlPreview").then((m) => ({ default: m.HtmlPreview })));
const MarkdownPreview = lazy(() =>
  import("./MarkdownPreview").then((m) => ({ default: m.MarkdownPreview })),
);
const PptxPreview = lazy(() => import("./PptxPreview").then((m) => ({ default: m.PptxPreview })));
const SpreadsheetPreview = lazy(() =>
  import("./SpreadsheetPreview").then((m) => ({ default: m.SpreadsheetPreview })),
);
const TextPreview = lazy(() => import("./TextPreview").then((m) => ({ default: m.TextPreview })));

interface FilePreviewBodyProps {
  file: MessageFile;
  kind: PreviewFileKind;
  loading: boolean;
  error: string | null;
  bytes: Uint8Array | null;
  blobUrl: string | null;
  textContent: string;
  zoomed: boolean;
  reloadNonce: number;
}

const PreviewChunkFallback = () => (
  <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
    <Loader2 className="h-5 w-5 animate-spin text-[var(--sl-link)]" />
    Loading viewer...
  </div>
);

/** Renders the active file viewer (image, PDF, audio, video, Office, Markdown, HTML, text). */
export function FilePreviewBody({
  file,
  kind,
  loading,
  error,
  bytes,
  blobUrl,
  textContent,
  zoomed,
  reloadNonce,
}: FilePreviewBodyProps) {
  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--sl-link)]" />
        Loading preview...
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <AlertTriangle className="h-7 w-7 text-[var(--sl-danger-text)]" />
        <p className="max-w-md text-xs text-[var(--sl-text-secondary)]">{error}</p>
      </div>
    );
  }
  if (kind === "image" && blobUrl) {
    return (
      <div className="flex h-full items-center justify-center overflow-auto p-4">
        <img
          src={blobUrl}
          alt={file.title || file.name}
          className={zoomed ? "max-w-none" : "max-h-full max-w-full rounded object-contain"}
        />
      </div>
    );
  }
  if (kind === "pdf" && blobUrl) {
    return (
      <iframe
        key={reloadNonce}
        src={blobUrl}
        title={file.title || file.name}
        className="h-full w-full border-0"
      />
    );
  }
  if (kind === "audio" && blobUrl) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6">
        <FileAudio className="h-12 w-12 text-[var(--sl-link)]" />
        <p className="text-sm font-medium text-[var(--sl-text-primary)]">{file.title || file.name}</p>
        <audio controls autoPlay={false} src={blobUrl} className="w-full max-w-md" />
      </div>
    );
  }
  if (kind === "video" && blobUrl) {
    return (
      <div className="flex h-full items-center justify-center bg-black p-4">
        <video controls src={blobUrl} className="max-h-full max-w-full rounded" />
      </div>
    );
  }
  if (kind === "word" && bytes) {
    return (
      <Suspense fallback={<PreviewChunkFallback />}>
        <DocxPreview bytes={bytes} fileName={file.name} />
      </Suspense>
    );
  }
  if (kind === "pptx" && bytes) {
    return (
      <Suspense fallback={<PreviewChunkFallback />}>
        <PptxPreview bytes={bytes} fileName={file.name} />
      </Suspense>
    );
  }
  if (kind === "spreadsheet" && bytes) {
    return (
      <Suspense fallback={<PreviewChunkFallback />}>
        <SpreadsheetPreview bytes={bytes} fileName={file.name} />
      </Suspense>
    );
  }
  if (kind === "markdown") {
    return (
      <Suspense fallback={<PreviewChunkFallback />}>
        <MarkdownPreview text={textContent} />
      </Suspense>
    );
  }
  if (kind === "html") {
    return (
      <Suspense fallback={<PreviewChunkFallback />}>
        <HtmlPreview text={textContent} fileName={file.name} reloadKey={reloadNonce} />
      </Suspense>
    );
  }
  if (kind === "text") {
    return (
      <Suspense fallback={<PreviewChunkFallback />}>
        <TextPreview text={textContent} fileName={file.name} />
      </Suspense>
    );
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <FileText className="h-10 w-10 text-[var(--sl-text-muted)]" />
      <p className="text-sm font-medium text-[var(--sl-text-primary)]">
        Inline preview is not available for this file type.
      </p>
      <p className="text-xs text-[var(--sl-text-muted)]">
        Use the Download button above to open it locally.
      </p>
    </div>
  );
}
