import { useState } from "react";
import { tauriApi } from "@/services/tauri";

interface UseComposerSubmitOptions {
  workspaceId: string | null;
  channelId: string;
  threadTs?: string;
  sending: boolean;
  onSend: (text: string) => Promise<boolean>;
  onReset: () => void;
  onFileUploaded?: () => void;
}

export function useComposerSubmit({
  workspaceId,
  channelId,
  threadTs,
  sending,
  onSend,
  onReset,
  onFileUploaded,
}: UseComposerSubmitOptions) {
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const submit = async (draft: string) => {
    if (sending || uploading) return;
    if (pendingFile && workspaceId) {
      setUploading(true);
      try {
        const bytes = Array.from(new Uint8Array(await pendingFile.arrayBuffer()));
        await tauriApi.uploadFileBytes(
          workspaceId,
          channelId,
          pendingFile.name,
          bytes,
          draft.trim() || undefined,
          threadTs,
        );
        setPendingFile(null);
        onReset();
        onFileUploaded?.();
      } catch (err) {
        setStatusNotice(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setUploading(false);
      }
      return;
    }

    if (!draft.trim()) return;
    const ok = await onSend(draft);
    if (ok) onReset();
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
    pendingFile,
    setPendingFile,
    uploading,
    statusNotice,
    setStatusNotice,
    submit,
    schedule,
    uploadSnippet,
  };
}
