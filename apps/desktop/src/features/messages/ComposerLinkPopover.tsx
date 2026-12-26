import { useRef, useState, type FormEvent } from "react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";

interface ComposerLinkPopoverProps {
  initialText?: string;
  onInsert: (url: string, label: string) => void;
  onClose: () => void;
}

export function ComposerLinkPopover({
  initialText = "",
  onInsert,
  onClose,
}: ComposerLinkPopoverProps) {
  const [label, setLabel] = useState(initialText);
  const [url, setUrl] = useState("https://");
  const ref = useRef<HTMLDivElement>(null);
  useDismissibleLayer(true, onClose, ref);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedUrl = url.trim();
    if (!trimmedUrl || trimmedUrl === "https://") return;
    const normalized = /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : `https://${trimmedUrl}`;
    onInsert(normalized, label.trim() || normalized);
    onClose();
  };

  return (
    <form
      ref={ref as unknown as React.RefObject<HTMLFormElement>}
      onSubmit={handleSubmit}
      className="absolute bottom-full left-3 z-50 mb-1.5 w-80 space-y-2 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3 shadow-xl"
    >
      <p className="text-xs font-semibold text-[var(--sl-text-primary)]">Insert link</p>
      <div className="space-y-1">
        <label className="block text-[11px] text-[var(--sl-text-muted)]">Text</label>
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Display text"
          className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
        />
      </div>
      <div className="space-y-1">
        <label className="block text-[11px] text-[var(--sl-text-muted)]">URL</label>
        <input
          type="text"
          autoFocus
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
          }}
          placeholder="https://example.com"
          className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
        />
      </div>
      <div className="flex justify-end gap-1.5 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-2.5 py-1 text-xs text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="rounded-md bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
        >
          Save
        </button>
      </div>
    </form>
  );
}
