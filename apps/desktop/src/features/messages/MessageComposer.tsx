import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Loader2, Send } from "lucide-react";

interface MessageComposerProps {
  channelId: string;
  initialDraft?: string;
  placeholder: string;
  sending: boolean;
  onDraftChange?: (text: string) => void;
  onSend: (text: string) => Promise<boolean>;
}

export function MessageComposer({
  channelId,
  initialDraft = "",
  placeholder,
  sending,
  onDraftChange,
  onSend,
}: MessageComposerProps) {
  const [draft, setDraft] = useState(initialDraft);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setDraft(initialDraft);
  }, [channelId, initialDraft]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const handleChange = (next: string) => {
    setDraft(next);
    if (!onDraftChange) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => onDraftChange(next), 350);
  };

  const submit = async () => {
    if (!draft.trim() || sending) return;
    const ok = await onSend(draft);
    if (ok) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setDraft("");
      onDraftChange?.("");
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <div className="shrink-0 bg-[var(--sl-canvas-bg)] px-5 pb-4 pt-2">
      <div className="rounded-lg border border-[var(--sl-composer-border)] bg-[var(--sl-composer-bg)] transition-colors focus-within:border-[var(--sl-composer-focus-border)]">
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full resize-none bg-transparent px-3.5 pt-2.5 pb-1 text-[14px] text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
        />
        <div className="flex items-center justify-between px-3 pb-2 pt-1">
          <span className="text-[11px] text-[var(--sl-text-muted)]">
            <kbd className="font-mono">Enter</kbd> to send ·{" "}
            <kbd className="font-mono">Shift+Enter</kbd> for new line
          </span>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!draft.trim() || sending}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] transition-colors hover:bg-[var(--sl-accent-hover)] disabled:opacity-40"
          >
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
