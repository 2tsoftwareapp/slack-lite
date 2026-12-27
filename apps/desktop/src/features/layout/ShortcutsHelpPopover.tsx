import { X } from "lucide-react";
import { useRef } from "react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { formatShortcut, KEYS } from "@/lib/keyboard";

interface ShortcutsHelpPopoverProps {
  onClose: () => void;
}

const SHORTCUT_ITEMS = [
  { label: "Quick find & search", combo: { key: KEYS.K, mod: true } },
  { label: "Find in channel", combo: { key: "f", mod: true } },
  { label: "Toggle channel sidebar", combo: { key: "d", mod: true, shift: true } },
  { label: "History back / forward", combo: { key: "[", mod: true }, suffix: " / ]" },
  { label: "Cycle unread channels", combo: { key: KEYS.ARROW_DOWN, alt: true }, suffix: " / ↑" },
  { label: "Mark channel read", combo: { key: KEYS.ESCAPE } },
  { label: "Mark all read", combo: { key: KEYS.ESCAPE, shift: true } },
  { label: "Edit last message (empty box)", combo: { key: KEYS.ARROW_UP } },
  { label: "Switch workspace 1–9", combo: { key: "1", mod: true } },
  { label: "Preferences & themes", combo: { key: KEYS.COMMA, mod: true } },
  { label: "UI zoom in / out / reset", combo: { key: "+", mod: true }, suffix: " / - / 0" },
  { label: "Resource monitor", combo: { key: KEYS.M, mod: true, shift: true } },
  { label: "Refresh current channel", combo: { key: KEYS.R, mod: true, shift: true } },
];

export function ShortcutsHelpPopover({ onClose }: ShortcutsHelpPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  useDismissibleLayer(true, onClose, ref);

  return (
    <div
      ref={ref}
      data-shortcuts-help="true"
      className="absolute top-11 right-3 z-50 w-80 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3.5 text-[var(--sl-text-primary)] shadow-xl"
    >
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="text-xs font-bold">Keyboard shortcuts</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-0.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <dl className="divide-y divide-[var(--sl-canvas-border)] text-xs">
        {SHORTCUT_ITEMS.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-2 py-1.5">
            <dt className="text-[var(--sl-text-secondary)]">{item.label}</dt>
            <dd className="shrink-0">
              <kbd className="rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--sl-text-primary)]">
                {formatShortcut(item.combo)}
                {item.suffix ?? ""}
              </kbd>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
