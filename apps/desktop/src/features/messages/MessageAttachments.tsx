import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Download, ExternalLink, Eye, Loader2 } from "lucide-react";
import { runAsyncAction, type AsyncState } from "@/lib/asyncState";
import { openExternalUrl } from "@/lib/externalLink";
import { tauriApi } from "@/services/tauri";
import { formatFileSize } from "@/components/ui";
import { classifyFileKind } from "@/features/files/fileKind";
import { FileKindIcon } from "@/features/files/FileKindIcon";
import { FilePreviewModal } from "@/features/files/FilePreviewModal";
import { InlineImagePreview } from "@/features/files/InlineImagePreview";
import { SlackMessageText } from "./SlackMessageText";
import type { MessageAttachment, MessageFile } from "@/types";

interface MessageAttachmentsProps {
  workspaceId: string;
  files: MessageFile[];
  attachments: MessageAttachment[];
  highlightTokens?: string[];
}

export function MessageAttachments({
  workspaceId,
  files,
  attachments,
  highlightTokens,
}: MessageAttachmentsProps) {
  const [downloadStates, setDownloadStates] = useState<Record<string, AsyncState>>({});
  const [downloadedPath, setDownloadedPath] = useState<Record<string, string>>({});
  const [previewFile, setPreviewFile] = useState<MessageFile | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  if (files.length === 0 && attachments.length === 0) return null;

  const handleDownload = async (file: MessageFile) => {
    if (!file.urlPrivate) return;
    await runAsyncAction({
      key: `file:download:${file.id}`,
      mode: "drop",
      timeoutMs: 60_000,
      onStart: (next) => {
        if (mountedRef.current) setDownloadStates((prev) => ({ ...prev, [file.id]: next }));
      },
      task: () => tauriApi.downloadFile(workspaceId, file.urlPrivate!, file.name),
      onSuccess: (saved, next) => {
        if (!mountedRef.current) return;
        setDownloadedPath((prev) => ({ ...prev, [file.id]: saved.path }));
        setDownloadStates((prev) => ({ ...prev, [file.id]: next }));
        void tauriApi.revealInFileManager(saved.path);
      },
      onError: (_err, next) => {
        if (mountedRef.current) setDownloadStates((prev) => ({ ...prev, [file.id]: next }));
      },
    });
  };

  return (
    <div className="mt-2 space-y-2">
      {files.length > 0 && (
        <div className="flex flex-wrap items-start gap-2">
          {files.map((file) => {
            const kind = classifyFileKind(file);
            const canPreview = Boolean(file.urlPrivate || file.textPreview);
            const dl = downloadStates[file.id];
            const isBusy = dl?.status === "loading";
            const dlError = dl?.status === "error" ? dl.error?.message : null;
            const savedTo = downloadedPath[file.id];

            const hasInlineThumb =
              (kind === "image" && Boolean(file.thumbUrl || file.urlPrivate)) ||
              ((kind === "pdf" || kind === "word" || kind === "spreadsheet" || kind === "pptx") &&
                Boolean(file.thumbUrl));

            if (hasInlineThumb) {
              return (
                <InlineImagePreview
                  key={file.id}
                  workspaceId={workspaceId}
                  file={file}
                  onPreview={() => setPreviewFile(file)}
                  onDownload={() => void handleDownload(file)}
                />
              );
            }

            return (
              <div
                key={file.id}
                className="flex max-w-sm items-center gap-2.5 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-2 transition-colors hover:border-[var(--sl-link)]/60"
              >
                <button
                  type="button"
                  disabled={!canPreview}
                  onClick={() => setPreviewFile(file)}
                  title={canPreview ? `Preview ${file.name}` : file.name}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left disabled:cursor-default"
                >
                  <FileKindIcon kind={kind} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[var(--sl-text-primary)]">
                      {file.title || file.name}
                    </p>
                    <p
                      className="truncate text-[11px]"
                      style={{
                        color: dlError ? "var(--sl-danger-text)" : "var(--sl-text-muted)",
                      }}
                    >
                      {dlError ??
                        ([file.filetype?.toUpperCase(), formatFileSize(file.size)]
                          .filter(Boolean)
                          .join(" · ") ||
                          "Attachment")}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  {canPreview && (
                    <button
                      type="button"
                      title={`Preview ${file.name}`}
                      onClick={() => setPreviewFile(file)}
                      className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:text-[var(--sl-link)]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {file.urlPrivate && (
                    <button
                      type="button"
                      title={
                        dlError
                          ? `Failed: ${dlError} — click to retry`
                          : savedTo
                            ? `Saved to ${savedTo} — click to reveal`
                            : `Download ${file.name}`
                      }
                      onClick={() =>
                        savedTo
                          ? void tauriApi.revealInFileManager(savedTo)
                          : void handleDownload(file)
                      }
                      disabled={isBusy}
                      className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)] disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : dlError ? (
                        <AlertCircle className="h-3.5 w-3.5 text-[var(--sl-danger-text)]" />
                      ) : savedTo ? (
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

      {attachments.map((att, idx) => (
        <div
          key={idx}
          className="flex max-w-xl items-stretch justify-between gap-3 overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]/65 text-xs"
        >
          <div className="min-w-0 flex-1 px-3.5 py-2.5">
            {att.title &&
              (att.titleLink ? (
                <a
                  href={att.titleLink}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    void openExternalUrl(att.titleLink!);
                  }}
                  className="inline-flex items-center gap-1 text-[13px] font-bold text-[var(--sl-text-primary)] hover:text-[var(--sl-link)] hover:underline"
                >
                  <span className="truncate">{att.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-[var(--sl-text-muted)]" />
                </a>
              ) : (
                <p className="text-[13px] font-bold text-[var(--sl-text-primary)]">{att.title}</p>
              ))}
            {(att.text || att.fallback) && (
              <div className="mt-1">
                <SlackMessageText
                  text={att.text || att.fallback || ""}
                  highlightTokens={highlightTokens}
                />
              </div>
            )}
            {(att.serviceName || att.authorName) && (
              <p className="mt-2 text-[11px] font-medium text-[var(--sl-text-muted)]">
                {att.serviceName || att.authorName}
              </p>
            )}
          </div>
          {att.imageUrl && (
            <img
              src={att.imageUrl}
              alt={att.title || "Attachment preview"}
              loading="lazy"
              className="w-36 shrink-0 border-l border-[var(--sl-canvas-border)] object-cover"
            />
          )}
        </div>
      ))}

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
