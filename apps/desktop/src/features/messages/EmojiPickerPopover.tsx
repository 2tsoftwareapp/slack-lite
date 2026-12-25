import { useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { useAppStore } from "@/stores/useAppStore";

interface EmojiPickerPopoverProps {
  onSelect: (shortcode: string, unicode?: string) => void;
  onClose: () => void;
  align?: "left" | "right";
  position?: "top" | "bottom";
}

const BUILTIN_EMOJIS: ReadonlyArray<{ name: string; emoji: string }> = [
  { name: "+1", emoji: "👍" },
  { name: "-1", emoji: "👎" },
  { name: "white_check_mark", emoji: "✅" },
  { name: "eyes", emoji: "👀" },
  { name: "raised_hands", emoji: "🙌" },
  { name: "tada", emoji: "🎉" },
  { name: "fire", emoji: "🔥" },
  { name: "heart", emoji: "❤️" },
  { name: "rocket", emoji: "🚀" },
  { name: "pray", emoji: "🙏" },
  { name: "clap", emoji: "👏" },
  { name: "100", emoji: "💯" },
  { name: "smile", emoji: "😄" },
  { name: "joy", emoji: "😂" },
  { name: "grin", emoji: "😁" },
  { name: "wink", emoji: "😉" },
  { name: "thinking_face", emoji: "🤔" },
  { name: "sweat_smile", emoji: "😅" },
  { name: "sob", emoji: "😭" },
  { name: "sunglasses", emoji: "😎" },
  { name: "party_popper", emoji: "🥳" },
  { name: "wave", emoji: "👋" },
  { name: "ok_hand", emoji: "👌" },
  { name: "muscle", emoji: "💪" },
  { name: "sparkles", emoji: "✨" },
  { name: "star", emoji: "⭐" },
  { name: "bulb", emoji: "💡" },
  { name: "warning", emoji: "⚠️" },
  { name: "x", emoji: "❌" },
  { name: "bug", emoji: "🐛" },
  { name: "wrench", emoji: "🔧" },
  { name: "memo", emoji: "📝" },
];

export function EmojiPickerPopover({
  onSelect,
  onClose,
  align = "right",
  position = "bottom",
}: EmojiPickerPopoverProps) {
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  useDismissibleLayer(true, onClose, containerRef);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const customEmojis = useAppStore((s) =>
    activeWorkspaceId ? (s.customEmojisByWorkspace[activeWorkspaceId] ?? null) : null,
  );

  const q = query.trim().toLowerCase();

  const filteredBuiltin = useMemo(
    () => (q ? BUILTIN_EMOJIS.filter((e) => e.name.includes(q)) : BUILTIN_EMOJIS),
    [q],
  );

  const filteredCustom = useMemo(() => {
    if (!customEmojis) return [];
    return Object.entries(customEmojis)
      .filter(([name]) => !q || name.toLowerCase().includes(q))
      .slice(0, 48);
  }, [customEmojis, q]);

  return (
    <div
      ref={containerRef}
      className={`absolute z-50 w-72 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-2.5 shadow-xl ${
        align === "right" ? "right-0" : "left-0"
      } ${position === "top" ? "bottom-10" : "top-9"}`}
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

      <div className="max-h-56 space-y-2 overflow-y-auto pr-0.5">
        {filteredBuiltin.length > 0 && (
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
              Standard
            </p>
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
}
