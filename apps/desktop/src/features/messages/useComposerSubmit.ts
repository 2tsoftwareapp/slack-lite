import { useRef, useState } from "react";
import { tauriApi } from "@/services/tauri";

export interface PendingAttachment {
  id: string;
  file: File;
  caption: string;
  status: "queued" | "uploading" | "done" | "error";
  progress: number;
  error?: string;
}

const MAX_FILES_PER_MESSAGE = 10;

interface UseComposerSubmitOptions {
  workspaceId: string | null;
  channelId: string;
  threadTs?: string;
  onSend: (text: string) => Promise<boolean>;
  onReset: () => void;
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
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const cancelRef = useRef(false);

  const addFiles = (incoming: FileList | File[]) => {
    const list = Array.from(incoming);
    if (list.length === 0) return;
    setAttachments((prev) => {
      const existingKeys = new Set(prev.map((a) => `${a.file.name}:${a.file.size}:${a.file.lastModified}`));
      const next = [...prev];
      for (const file of list) {
        if (next.length >= MAX_FILES_PER_MESSAGE) break;
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);
        next.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          caption: "",
          status: "queued",
          progress: 0,
        });
      }
      return next;
    });
  };

  const removeFile = (id: string) => {
    if (uploading) return;
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const updateCaption = (id: string, caption: string) => {
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, caption } : a)));
  };

  const clearFiles = () => {
    cancelRef.current = true;
    setAttachments([]);
    setUploading(false);
  };

  const cancelUpload = () => {
    cancelRef.current = true;
    setStatusNotice("Upload cancelled");
  };

  const submit = async (draft: string) => {
    if (uploading) return;
    if (attachments.length > 0 && workspaceId) {
      cancelRef.current = false;
      setUploading(true);
      setStatusNotice(null);
      let anyUploaded = false;
      let failed = false;

      for (let i = 0; i < attachments.length; i++) {
        if (cancelRef.current) {
          failed = true;
          break;
        }
        const item = attachments[i];
        setAttachments((prev) =>
          prev.map((a) => (a.id === item.id ? { ...a, status: "uploading", progress: 25, error: undefined } : a)),
        );
        try {
          const bytes = Array.from(new Uint8Array(await item.file.arrayBuffer()));
          if (cancelRef.current) {
            failed = true;
            break;
          }
          setAttachments((prev) =>
            prev.map((a) => (a.id === item.id ? { ...a, progress: 65 } : a)),
          );
          const comment =
            item.caption.trim() || (i === 0 ? draft.trim() : "") || undefined;
          await tauriApi.uploadFileBytes(
            workspaceId,
            channelId,
            item.file.name,
            bytes,
            comment,
            threadTs,
          );
          anyUploaded = true;
          setAttachments((prev) =>
            prev.map((a) => (a.id === item.id ? { ...a, status: "done", progress: 100 } : a)),
          );
        } catch (err) {
          failed = true;
          const msg = err instanceof Error ? err.message : "Upload failed";
          setAttachments((prev) =>
            prev.map((a) => (a.id === item.id ? { ...a, status: "error", error: msg } : a)),
          );
          setStatusNotice(msg);
        }
      }

      setUploading(false);
      if (anyUploaded) onFileUploaded?.();
      if (!failed && !cancelRef.current) {
        setAttachments([]);
        onReset();
      } else {
        setAttachments((prev) => prev.filter((a) => a.status !== "done"));
      }
      return;
    }

    const trimmed = draft.trim();
    if (!trimmed) return;
    const isSlash = trimmed.startsWith("/");
    if (!isSlash) onReset();
    const ok = await onSend(draft);
    if (isSlash && ok) onReset();
  };

  const schedule = async (draft: string, postAtSecs: number) => {
    if (!workspaceId || !draft.trim()) return;
    try {
      await tauriApi.scheduleMessage(workspaceId, channelId, draft.trim(), postAtSecs, threadTs);
      onReset();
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
    setUploading(true);
    try {
      const bytes = Array.from(new TextEncoder().encode(content));
      await tauriApi.uploadFileBytes(workspaceId, channelId, fileName, bytes, comment, threadTs);
      onFileUploaded?.();
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : "Snippet upload failed");
    } finally {
      setUploading(false);
    }
  };

  return {
    attachments,
    addFiles,
    removeFile,
    updateCaption,
    clearFiles,
    cancelUpload,
    uploading,
    statusNotice,
    setStatusNotice,
    submit,
    schedule,
    uploadSnippet,
  };
}
