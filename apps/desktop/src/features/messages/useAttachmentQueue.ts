import { useRef, useState } from "react";

export interface PendingAttachment {
  id: string;
  file: File;
  caption: string;
  status: "queued" | "uploading" | "done" | "error";
  progress: number;
  error?: string;
}

const MAX_FILES_PER_MESSAGE = 10;

/** Manages staged composer attachments (add, dedupe, caption, remove, progress, cancel). */
export function useAttachmentQueue() {
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const cancelRef = useRef(false);

  const addFiles = (incoming: FileList | File[]) => {
    const list = Array.from(incoming);
    if (list.length === 0) return;
    setAttachments((prev) => {
      const existingKeys = new Set(
        prev.map((a) => `${a.file.name}:${a.file.size}:${a.file.lastModified}`),
      );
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

  const patchStatus = (
    id: string,
    patch: Partial<Pick<PendingAttachment, "status" | "progress" | "error">>,
  ) => {
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const clearFiles = () => {
    cancelRef.current = true;
    setAttachments([]);
    setUploading(false);
  };

  return {
    attachments,
    setAttachments,
    uploading,
    setUploading,
    cancelRef,
    addFiles,
    removeFile,
    updateCaption,
    patchStatus,
    clearFiles,
  };
}
