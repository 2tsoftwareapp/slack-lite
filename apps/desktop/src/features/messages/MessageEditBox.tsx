import { useRef, useState } from "react";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";

interface MessageEditBoxProps {
  initialText: string;
  onSave: (text: string) => Promise<boolean>;
  onCancel: () => void;
}

export function MessageEditBox({ initialText, onSave, onCancel }: MessageEditBoxProps) {
  const [draft, setDraft] = useState(initialText);
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const commit = async () => {
    if (!draft.trim() || saving) return;
    setSaving(true);
    const ok = await onSave(draft);
    setSaving(false);
    if (ok) onCancel();
  };

  useKeyBindings(
    [
      { key: KEYS.ESCAPE, allowInInput: true, handler: onCancel },
      { key: KEYS.ENTER, allowInInput: true, handler: () => void commit() },
    ],
    { targetRef: textareaRef },
  );

  return (
    <div className="mt-1 rounded-lg border border-[var(--sl-composer-focus-border)] bg-[var(--sl-composer-bg)] p-2.5">
      <textarea
        ref={textareaRef}
        rows={2}
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="w-full resize-none bg-transparent text-[13px] text-[var(--sl-text-primary)] focus:outline-none"
      />
      <div className="mt-1.5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded px-2.5 py-1 text-xs text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={saving || !draft.trim()}
          onClick={() => void commit()}
          className="rounded bg-[var(--sl-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-45"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}
