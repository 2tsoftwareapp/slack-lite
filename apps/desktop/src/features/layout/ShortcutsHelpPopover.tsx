import { useRef } from "react";
import { X } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { formatShortcut, KEYS } from "@/lib/keyboard";

interface ShortcutsHelpPopoverProps {
  onClose: () => void;
}

const SHORTCUT_ITEMS = [
  { label: "Quick find & search", combo: { key: KEYS.K, mod: true } },
  { label: "Preferences & themes", combo: { key: KEYS.COMMA, mod: true } },
  { label: "Resource monitor", combo: { key: KEYS.M, mod: true, shift: true } },
  { label: "Refresh current channel", combo: { key: KEYS.R, mod: true, shift: true } },
  { label: "Switch workspace 1–9", combo: { key: "1", mod: true } },
  { label: "Close thread / search", combo: { key: KEYS.ESCAPE } },
];

export function ShortcutsHelpPopover({ onClose }: ShortcutsHelpPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  useDismissibleLayer(true, onClose, ref);

  return (
    <div
      ref={ref}
      className="absolute top-11 right-3 z-50 w-72 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3.5 text-[var(--sl-text-primary)] shadow-xl"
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
          <div key={item.label} className="flex items-center justify-between py-1.5">
            <dt className="text-[var(--sl-text-secondary)]">{item.label}</dt>
            <dd>
              <kbd className="rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--sl-text-primary)]">
                {formatShortcut(item.combo)}
              </kbd>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
