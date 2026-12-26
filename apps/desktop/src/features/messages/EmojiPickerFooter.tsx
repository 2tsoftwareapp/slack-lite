import { saveSkinTone, SKIN_TONE_SWATCHES } from "@/lib/slackEmoji";

interface EmojiPickerFooterProps {
  hovered: { label: string; glyph?: string; url?: string } | null;
  skinTone: number;
  onSelectSkinTone: (tone: number) => void;
}

/** Hover preview + skin-tone selector footer for `EmojiPickerPopover`. */
export function EmojiPickerFooter({
  hovered,
  skinTone,
  onSelectSkinTone,
}: EmojiPickerFooterProps) {
  return (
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
              onSelectSkinTone(idx);
              saveSkinTone(idx);
            }}
            className={`flex h-5 w-5 items-center justify-center rounded text-xs transition-colors ${
              skinTone === idx
                ? "bg-[var(--sl-link)]/25 ring-1 ring-[var(--sl-link)]"
                : "opacity-65 hover:opacity-100"
            }`}
          >
            {swatch}
          </button>
        ))}
      </div>
    </div>
  );
}
