import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, Download, Eye, Loader2 } from "lucide-react";
import { runAsyncAction, type AsyncState } from "@/lib/asyncState";
import { extractDirectGifUrl } from "@/lib/gifSearch";
import { tauriApi } from "@/services/tauri";
import { formatFileSize } from "@/components/ui";
import { classifyFileKind } from "@/features/files/fileKind";
import { FileKindIcon } from "@/features/files/FileKindIcon";
import { FilePreviewModal } from "@/features/files/FilePreviewModal";
import { InlineImagePreview } from "@/features/files/InlineImagePreview";
import { extractSlackPermalinks } from "./linkUnfurl";
import { LinkUnfurlCard } from "./LinkUnfurlCard";
import { SlackQuoteCard } from "./SlackQuoteCard";
import type { MessageAttachment, MessageFile } from "@/types";

interface MessageAttachmentsProps {
  workspaceId: string;
  messageTs?: string;
  messageText?: string;
  files: MessageFile[];
  attachments: MessageAttachment[];
  highlightTokens?: string[];
}

export function MessageAttachments({
  workspaceId,
  messageTs = "",
  messageText = "",
  files,
  attachments,
  highlightTokens,
}: MessageAttachmentsProps) {
  const [downloadStates, setDownloadStates] = useState<Record<string, AsyncState>>({});
  const [downloadedPath, setDownloadedPath] = useState<Record<string, string>>({});
  const [previewFile, setPreviewFile] = useState<MessageFile | null>(null);
  const mountedRef = useRef(true);
  const permalinks = useMemo(() => extractSlackPermalinks(messageText), [messageText]);
  const inlineGifUrl = useMemo(
    () => (files.length === 0 ? extractDirectGifUrl(messageText) : null),
    [files.length, messageText],
  );
  const visibleAttachments = useMemo(
    () =>
      inlineGifUrl
        ? attachments.filter(
            (att) => att.imageUrl !== inlineGifUrl && att.titleLink !== inlineGifUrl,
          )
        : attachments,
    [attachments, inlineGifUrl],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  if (
    files.length === 0 &&
    visibleAttachments.length === 0 &&
    permalinks.length === 0 &&
    !inlineGifUrl
  ) {
    return null;
  }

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
      {inlineGifUrl && (
        <div
          data-inline-gif="true"
          className="inline-block overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]"
        >
          <img
            src={inlineGifUrl}
            alt="GIF"
            loading="lazy"
            className="max-h-60 max-w-xs object-contain"
          />
        </div>
      )}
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

      {visibleAttachments.map((att, idx) => (
        <LinkUnfurlCard
          key={`${messageTs}-att-${idx}`}
          dismissKey={`att:${workspaceId}:${messageTs}:${idx}`}
          attachment={att}
          highlightTokens={highlightTokens}
        />
      ))}

      {permalinks.map((permalink) => (
        <SlackQuoteCard
          key={`${permalink.channelId}:${permalink.ts}`}
          workspaceId={workspaceId}
          dismissKey={`quote:${workspaceId}:${messageTs}:${permalink.channelId}:${permalink.ts}`}
          permalink={permalink}
        />
      ))}

      {previewFile && (
        <FilePreviewModal
          workspaceId={workspaceId}
          file={previewFile}
          files={files}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
}
