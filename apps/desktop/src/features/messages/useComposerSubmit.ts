import { useRef, useState } from "react";
import { normalizeCommandError, tauriApi } from "@/services/tauri";
import { type PendingAttachment, useAttachmentQueue } from "./useAttachmentQueue";

export type { PendingAttachment };

interface UseComposerSubmitOptions {
  workspaceId: string | null;
  channelId: string;
  threadTs?: string;
  onSend: (text: string) => Promise<boolean>;
  onReset: (expectedDraft: string) => void;
  onFileUploaded?: () => void;
}

export function useComposerSubmit({
  workspaceId,
  channelId,
  threadTs,
  onSend,
  onReset,
  onFileUploaded,
}: UseComposerSubmitOptions) {
  const queue = useAttachmentQueue();
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const cancelUpload = () => {
    queue.cancelRef.current = true;
    setStatusNotice("Upload cancelled");
  };

  const submit = async (draft: string) => {
    if (queue.uploading || submittingRef.current) return;
    if (queue.attachments.length > 0 && workspaceId) {
      queue.cancelRef.current = false;
      queue.setUploading(true);
      setStatusNotice(null);
      let anyUploaded = false;
      let failed = false;

      for (let i = 0; i < queue.attachments.length; i++) {
        if (queue.cancelRef.current) {
          failed = true;
          break;
        }
        const item = queue.attachments[i];
        queue.patchStatus(item.id, { status: "uploading", progress: 25, error: undefined });
        try {
          const bytes = Array.from(new Uint8Array(await item.file.arrayBuffer()));
          if (queue.cancelRef.current) {
            failed = true;
            break;
          }
          queue.patchStatus(item.id, { progress: 65 });
          const comment = item.caption.trim() || (i === 0 ? draft.trim() : "") || undefined;
          await tauriApi.uploadFileBytes(
            workspaceId,
            channelId,
            item.file.name,
            bytes,
            comment,
            threadTs,
          );
          anyUploaded = true;
          queue.patchStatus(item.id, { status: "done", progress: 100 });
        } catch (err) {
          failed = true;
          const msg = err instanceof Error ? err.message : "Upload failed";
          queue.patchStatus(item.id, { status: "error", error: msg });
          setStatusNotice(msg);
        }
      }

      queue.setUploading(false);
      if (anyUploaded) onFileUploaded?.();
      if (!failed && !queue.cancelRef.current) {
        queue.setAttachments([]);
        onReset(draft);
      } else {
        queue.setAttachments((prev) => prev.filter((a) => a.status !== "done"));
      }
      return;
    }

    if (!draft.trim()) return;
    submittingRef.current = true;
    setSubmitting(true);
    setStatusNotice(null);
    try {
      if (await onSend(draft)) onReset(draft);
      else setStatusNotice("Could not send message. Your draft is still available.");
    } catch (error) {
      setStatusNotice(`${normalizeCommandError(error).message} Your draft is still available.`);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const schedule = async (draft: string, postAtSecs: number) => {
    if (!workspaceId || !draft.trim()) return;
    try {
      await tauriApi.scheduleMessage(workspaceId, channelId, draft.trim(), postAtSecs, threadTs);
      onReset(draft);
      const when = new Date(postAtSecs * 1000).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      setStatusNotice(`Scheduled for ${when}`);
      window.setTimeout(() => setStatusNotice(null), 3500);
    } catch {
      setStatusNotice("Could not schedule message");
    }
  };

  const uploadSnippet = async (fileName: string, content: string, comment?: string) => {
    if (!workspaceId) return;
    queue.setUploading(true);
    try {
      const bytes = Array.from(new TextEncoder().encode(content));
      await tauriApi.uploadFileBytes(workspaceId, channelId, fileName, bytes, comment, threadTs);
      onFileUploaded?.();
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : "Snippet upload failed");
    } finally {
      queue.setUploading(false);
    }
  };

  return {
    attachments: queue.attachments,
    addFiles: queue.addFiles,
    removeFile: queue.removeFile,
    updateCaption: queue.updateCaption,
    clearFiles: queue.clearFiles,
    cancelUpload,
    uploading: queue.uploading,
    submitting,
    statusNotice,
    setStatusNotice,
    submit,
    schedule,
    uploadSnippet,
  };
}
