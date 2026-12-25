import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { BellOff, Paperclip, X } from "lucide-react";
import { tauriApi } from "@/services/tauri";
import { ComposerFooterBar } from "./ComposerFooterBar";
import {
  applyMarkdownFormat,
  ComposerToolbar,
  type FormatAction,
} from "./ComposerToolbar";

interface MessageComposerProps {
  workspaceId?: string | null;
  channelId: string;
  initialDraft?: string;
  placeholder: string;
  sending: boolean;
  dndNotice?: string | null;
  onDraftChange?: (text: string) => void;
  onSend: (text: string) => Promise<boolean>;
  onFileUploaded?: () => void;
}

export function MessageComposer({
  workspaceId = null,
  channelId,
  initialDraft = "",
  placeholder,
  sending,
  dndNotice = null,
  onDraftChange,
  onSend,
  onFileUploaded,
}: MessageComposerProps) {
  const [draft, setDraft] = useState(initialDraft);
  const [showToolbar, setShowToolbar] = useState(true);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setDraft(initialDraft);
    setPendingFile(null);
    setStatusNotice(null);
  }, [channelId, initialDraft]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const updateDraft = (next: string) => {
    setDraft(next);
    if (!onDraftChange) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => onDraftChange(next), 350);
  };

  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? draft.length;
    const end = el?.selectionEnd ?? draft.length;
    updateDraft(`${draft.slice(0, start)}${snippet}${draft.slice(end)}`);
    window.requestAnimationFrame(() => {
      el?.focus();
      const pos = start + snippet.length;
      el?.setSelectionRange(pos, pos);
    });
  };

  const handleFormat = (action: FormatAction) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? draft.length;
    const end = el?.selectionEnd ?? draft.length;
    const { next, cursor } = applyMarkdownFormat(draft, start, end, action);
    updateDraft(next);
    window.requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(cursor, cursor);
    });
  };

  const handleFilePicked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file) setPendingFile(file);
    e.target.value = "";
  };

  const submit = async () => {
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
        );
        setPendingFile(null);
        setDraft("");
        onDraftChange?.("");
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
    if (ok) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setDraft("");
      onDraftChange?.("");
    }
  };

  const handleSchedule = async (postAtSecs: number) => {
    if (!workspaceId || !draft.trim()) return;
    try {
      await tauriApi.scheduleMessage(workspaceId, channelId, draft.trim(), postAtSecs);
      setDraft("");
      onDraftChange?.("");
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

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <div className="shrink-0 bg-[var(--sl-canvas-bg)] px-5 pb-4 pt-1">
      {dndNotice && (
        <div className="mb-1.5 flex items-center gap-1.5 px-1 text-xs text-[var(--sl-text-muted)]">
          <BellOff className="h-3.5 w-3.5 shrink-0" />
          <span>{dndNotice}</span>
        </div>
      )}

      {statusNotice && (
        <div className="mb-1.5 rounded bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs text-[var(--sl-link)]">
          {statusNotice}
        </div>
      )}

      <div className="rounded-lg border border-[var(--sl-composer-border)] bg-[var(--sl-composer-bg)] transition-colors focus-within:border-[var(--sl-composer-focus-border)]">
        {showToolbar && <ComposerToolbar onFormat={handleFormat} />}

        <textarea
          ref={textareaRef}
          rows={2}
          value={draft}
          onChange={(e) => updateDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full resize-none bg-transparent px-3.5 pt-2.5 pb-1 text-[14px] text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
        />

        {pendingFile && (
          <div className="mx-3 mb-1.5 inline-flex items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs text-[var(--sl-text-primary)]">
            <Paperclip className="h-3.5 w-3.5 text-[var(--sl-link)]" />
            <span className="max-w-xs truncate font-medium">{pendingFile.name}</span>
            <button
              type="button"
              onClick={() => setPendingFile(null)}
              className="rounded p-0.5 text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <input ref={fileInputRef} type="file" onChange={handleFilePicked} className="hidden" />
        <ComposerFooterBar
          workspaceId={workspaceId}
          showToolbar={showToolbar}
          canSend={Boolean(draft.trim() || pendingFile)}
          canSchedule={Boolean(draft.trim() && workspaceId)}
          busy={sending || uploading}
          onPickFile={() => fileInputRef.current?.click()}
          onToggleToolbar={() => setShowToolbar((v) => !v)}
          onInsert={insertAtCursor}
          onSend={() => void submit()}
          onSchedule={(ts) => void handleSchedule(ts)}
        />
      </div>
    </div>
  );
}
