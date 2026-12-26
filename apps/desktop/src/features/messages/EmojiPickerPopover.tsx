import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Search } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { ALL_BUILTIN_EMOJIS, type EmojiEntry } from "@/lib/slackEmoji";
import { useAppStore } from "@/stores/useAppStore";

interface EmojiPickerPopoverProps {
  onSelect: (shortcode: string, unicode?: string) => void;
  onClose: () => void;
  anchorRef?: RefObject<HTMLElement | null>;
  align?: "left" | "right";
  position?: "top" | "bottom";
}

type CategoryTab = "all" | EmojiEntry["category"] | "custom";

const TABS: ReadonlyArray<{ id: CategoryTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "frequently", label: "Top" },
  { id: "smileys", label: "Faces" },
  { id: "gestures", label: "Hands" },
  { id: "objects", label: "Work" },
  { id: "symbols", label: "Symbols" },
  { id: "custom", label: "Custom" },
];

const PICKER_WIDTH = 300;
const PICKER_HEIGHT = 310;

export function EmojiPickerPopover({
  onSelect,
  onClose,
  anchorRef,
  align = "right",
  position = "bottom",
}: EmojiPickerPopoverProps) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<CategoryTab>("all");
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  useDismissibleLayer(true, onClose, containerRef);

  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const customEmojis = useAppStore((s) =>
    activeWorkspaceId ? (s.customEmojisByWorkspace[activeWorkspaceId] ?? null) : null,
  );

  useLayoutEffect(() => {
    const anchor = anchorRef?.current;
    if (!anchor) return;
    const update = () => {
      const rect = anchor.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left = align === "right" ? rect.right - PICKER_WIDTH : rect.left;
      left = Math.max(8, Math.min(left, vw - PICKER_WIDTH - 8));

      const preferTop =
        position === "top" || (rect.bottom + PICKER_HEIGHT + 8 > vh && rect.top > PICKER_HEIGHT);
      let top = preferTop ? rect.top - PICKER_HEIGHT - 6 : rect.bottom + 6;
      top = Math.max(8, Math.min(top, vh - PICKER_HEIGHT - 8));
      setCoords({ top, left });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [align, anchorRef, position]);

  const q = query.trim().toLowerCase();

  const filteredBuiltin = useMemo(() => {
    if (tab === "custom" && !q) return [];
    return ALL_BUILTIN_EMOJIS.filter((e) => {
      if (q) return e.name.includes(q);
      return tab === "all" || e.category === tab;
    });
  }, [q, tab]);

  const filteredCustom = useMemo(() => {
    if (!customEmojis) return [];
    if (!q && tab !== "all" && tab !== "custom") return [];
    return Object.entries(customEmojis)
      .filter(([name]) => !q || name.toLowerCase().includes(q))
      .slice(0, 64);
  }, [customEmojis, q, tab]);

  const content = (
    <div
      ref={containerRef}
      style={
        anchorRef
          ? {
              position: "fixed",
              top: coords?.top ?? -9999,
              left: coords?.left ?? -9999,
              width: PICKER_WIDTH,
            }
          : { width: PICKER_WIDTH }
      }
      className={`${
        anchorRef ? "z-[100]" : `absolute z-50 ${align === "right" ? "right-0" : "left-0"} ${position === "top" ? "bottom-10" : "top-9"}`
      } rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-2.5 shadow-2xl`}
    >
      <div className="mb-2 flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-1">
        <Search className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
          }}
          placeholder="Search emoji..."
          className="w-full bg-transparent text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
        />
      </div>

      {!q && (
        <div className="mb-2 flex items-center gap-0.5 overflow-x-auto border-b border-[var(--sl-canvas-border)] pb-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                tab === t.id
                  ? "bg-[var(--sl-link)]/15 text-[var(--sl-link)]"
                  : "text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className="max-h-52 space-y-2 overflow-y-auto pr-0.5">
        {filteredBuiltin.length > 0 && (
          <div className="grid grid-cols-8 gap-0.5">
            {filteredBuiltin.map((item) => (
              <button
                key={item.name}
                type="button"
                title={`:${item.name}:`}
                onClick={() => {
                  onSelect(item.name, item.emoji);
                  onClose();
                }}
                className="flex h-7 w-7 items-center justify-center rounded text-base hover:bg-[var(--sl-canvas-hover)]"
              >
                {item.emoji}
              </button>
            ))}
          </div>
        )}

        {filteredCustom.length > 0 && (
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
              Workspace custom
            </p>
            <div className="grid grid-cols-8 gap-0.5">
              {filteredCustom.map(([name, url]) => (
                <button
                  key={name}
                  type="button"
                  title={`:${name}:`}
                  onClick={() => {
                    onSelect(name);
                    onClose();
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded hover:bg-[var(--sl-canvas-hover)]"
                >
                  <img src={url} alt={`:${name}:`} className="h-5 w-5 object-contain" />
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredBuiltin.length === 0 && filteredCustom.length === 0 && (
          <p className="py-4 text-center text-xs text-[var(--sl-text-muted)]">No matching emoji</p>
        )}
      </div>
    </div>
  );

  return anchorRef && typeof document !== "undefined"
    ? createPortal(content, document.body)
    : content;
}
