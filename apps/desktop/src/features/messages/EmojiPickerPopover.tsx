import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Clock, Search, Sparkles } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import {
  applySkinTone,
  EMOJI_CATEGORY_META,
  EMOJIS_BY_CATEGORY,
  getRecentEmojis,
  getSavedSkinTone,
  recordRecentEmoji,
  saveSkinTone,
  searchSlackEmojis,
  SKIN_TONE_SWATCHES,
  useFullEmojiReady,
  type EmojiCategoryId,
  type EmojiEntry,
} from "@/lib/slackEmoji";
import { useAppStore } from "@/stores/useAppStore";

interface EmojiPickerPopoverProps {
  onSelect: (shortcode: string, unicode?: string) => void;
  onClose: () => void;
  anchorRef?: RefObject<HTMLElement | null>;
  align?: "left" | "right";
  position?: "top" | "bottom";
}

type PickerTab = "recent" | EmojiCategoryId | "custom";

const PICKER_WIDTH = 340;
const PICKER_HEIGHT = 380;

export function EmojiPickerPopover({
  onSelect,
  onClose,
  anchorRef,
  align = "right",
  position = "bottom",
}: EmojiPickerPopoverProps) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<PickerTab>("people");
  const [skinTone, setSkinTone] = useState<number>(() => getSavedSkinTone());
  const [hovered, setHovered] = useState<{ label: string; glyph?: string; url?: string } | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  useDismissibleLayer(true, onClose, containerRef);

  const emojiReady = useFullEmojiReady(true);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const customEmojis = useAppStore((s) =>
    activeWorkspaceId ? (s.customEmojisByWorkspace[activeWorkspaceId] ?? null) : null,
  );
  const recentEmojis = useMemo(() => getRecentEmojis(), [emojiReady]);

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

  const visibleStandard = useMemo<EmojiEntry[]>(() => {
    if (q) return searchSlackEmojis(q, 96);
    if (tab === "recent") return recentEmojis;
    if (tab === "custom") return [];
    return EMOJIS_BY_CATEGORY.get(tab) ?? [];
  }, [emojiReady, q, recentEmojis, tab]);

  const visibleCustom = useMemo(() => {
    if (!customEmojis) return [];
    if (!q && tab !== "custom") return [];
    return Object.entries(customEmojis)
      .filter(([name]) => !q || name.toLowerCase().includes(q))
      .slice(0, 120);
  }, [customEmojis, q, tab]);

  const pickStandard = (entry: EmojiEntry) => {
    const { shortcode, unicode } = applySkinTone(entry, skinTone);
    recordRecentEmoji(entry.id);
    onSelect(shortcode, unicode);
    onClose();
  };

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
              height: PICKER_HEIGHT,
            }
          : { width: PICKER_WIDTH, height: PICKER_HEIGHT }
      }
      className={`${
        anchorRef
          ? "z-[100]"
          : `absolute z-50 ${align === "right" ? "right-0" : "left-0"} ${position === "top" ? "bottom-10" : "top-9"}`
      } flex flex-col overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] shadow-2xl`}
    >
      <div className="p-2.5 pb-1.5">
        <div className="flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
            }}
            placeholder="Search 1,870+ emojis..."
            className="w-full bg-transparent text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
          />
        </div>
      </div>

      {!q && (
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-2 pb-1">
          {recentEmojis.length > 0 && (
            <button
              type="button"
              title="Recently used"
              onClick={() => setTab("recent")}
              className={`rounded p-1 transition-colors ${
                tab === "recent"
                  ? "bg-[var(--sl-link)]/15 text-[var(--sl-link)]"
                  : "text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
            </button>
          )}
          {EMOJI_CATEGORY_META.map((c) => (
            <button
              key={c.id}
              type="button"
              title={c.label}
              onClick={() => setTab(c.id)}
              className={`rounded px-1 py-0.5 text-sm transition-colors ${
                tab === c.id ? "bg-[var(--sl-link)]/15" : "opacity-75 hover:bg-[var(--sl-canvas-hover)] hover:opacity-100"
              }`}
            >
              {c.icon}
            </button>
          ))}
          {customEmojis && Object.keys(customEmojis).length > 0 && (
            <button
              type="button"
              title="Workspace custom emojis"
              onClick={() => setTab("custom")}
              className={`rounded p-1 transition-colors ${
                tab === "custom"
                  ? "bg-[var(--sl-link)]/15 text-[var(--sl-link)]"
                  : "text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto p-2">
        {visibleStandard.length > 0 && (
          <div className="grid grid-cols-9 gap-0.5">
            {visibleStandard.map((item) => {
              const { shortcode, unicode } = applySkinTone(item, skinTone);
              return (
                <button
                  key={item.id}
                  type="button"
                  title={`:${shortcode}:`}
                  onMouseEnter={() => setHovered({ label: `:${shortcode}:`, glyph: unicode })}
                  onClick={() => pickStandard(item)}
                  className="flex h-8 w-8 items-center justify-center rounded text-lg hover:bg-[var(--sl-canvas-hover)]"
                >
                  {unicode}
                </button>
              );
            })}
          </div>
        )}

        {visibleCustom.length > 0 && (
          <div>
            {q && (
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
                Workspace custom
              </p>
            )}
            <div className="grid grid-cols-9 gap-0.5">
              {visibleCustom.map(([name, url]) => (
                <button
                  key={name}
                  type="button"
                  title={`:${name}:`}
                  onMouseEnter={() => setHovered({ label: `:${name}:`, url })}
                  onClick={() => {
                    onSelect(name);
                    onClose();
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded hover:bg-[var(--sl-canvas-hover)]"
                >
                  <img src={url} alt={`:${name}:`} loading="lazy" className="h-5 w-5 object-contain" />
                </button>
              ))}
            </div>
          </div>
        )}

        {visibleStandard.length === 0 && visibleCustom.length === 0 && (
          <p className="py-10 text-center text-xs text-[var(--sl-text-muted)]">No matching emoji</p>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--sl-text-muted)]">
          {hovered?.url ? (
            <img src={hovered.url} alt="" className="h-4 w-4 object-contain" />
          ) : hovered?.glyph ? (
            <span className="text-base leading-none">{hovered.glyph}</span>
          ) : null}
          <span className="truncate font-mono text-[11px]">{hovered?.label ?? "Pick an emoji"}</span>
        </div>

        <div className="flex shrink-0 items-center gap-0.5" title="Skin tone">
          {SKIN_TONE_SWATCHES.map((swatch, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setSkinTone(idx);
                saveSkinTone(idx);
              }}
              className={`flex h-5 w-5 items-center justify-center rounded text-xs transition-colors ${
                skinTone === idx ? "bg-[var(--sl-link)]/25 ring-1 ring-[var(--sl-link)]" : "opacity-65 hover:opacity-100"
              }`}
            >
              {swatch}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return anchorRef && typeof document !== "undefined"
    ? createPortal(content, document.body)
    : content;
}
