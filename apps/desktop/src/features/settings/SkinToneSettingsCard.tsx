import { Hand } from "lucide-react";
import { SKIN_TONE_SWATCHES } from "@/lib/slackEmoji";
import { useAppStore } from "@/stores/useAppStore";

const SKIN_TONE_LABELS = [
  "Default",
  "Light",
  "Medium-Light",
  "Medium",
  "Medium-Dark",
  "Dark",
] as const;

const PREVIEW_TONE_MODIFIERS = [
  "",
  "\u{1F3FB}",
  "\u{1F3FC}",
  "\u{1F3FD}",
  "\u{1F3FE}",
  "\u{1F3FF}",
] as const;
const PREVIEW_BASES = ["👍", "🙌", "👏", "🙏", "👌"] as const;

/** Official Slack-style Default Skin Tone selector persisted in localStorage & synced with the emoji picker. */
export function SkinToneSettingsCard() {
  const defaultSkinTone = useAppStore((s) => s.defaultSkinTone);
  const setDefaultSkinTone = useAppStore((s) => s.setDefaultSkinTone);
  const modifier = PREVIEW_TONE_MODIFIERS[defaultSkinTone] ?? "";

  return (
    <section
      data-skin-tone-settings="true"
      className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      <div className="mb-3 flex items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <Hand className="h-4 w-4 text-[var(--sl-link)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
              Default skin tone
            </h2>
            <p className="text-xs text-[var(--sl-text-muted)]">
              Applied automatically to people and hand emojis in the emoji picker
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-[var(--sl-canvas-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--sl-text-secondary)]">
          {SKIN_TONE_LABELS[defaultSkinTone] ?? "Default"}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Default skin tone">
          {SKIN_TONE_SWATCHES.map((swatch, idx) => {
            const active = defaultSkinTone === idx;
            return (
              <button
                key={swatch}
                type="button"
                role="radio"
                aria-checked={active}
                data-skin-tone-option={idx}
                title={SKIN_TONE_LABELS[idx]}
                onClick={() => setDefaultSkinTone(idx)}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border text-lg transition-colors ${
                  active
                    ? "border-[var(--sl-link)] bg-[var(--sl-link)]/15"
                    : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] hover:bg-[var(--sl-canvas-hover)]"
                }`}
              >
                {swatch}
              </button>
            );
          })}
        </div>

        <div
          data-skin-tone-preview="true"
          className="flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-1.5 text-base"
          title="Preview"
        >
          {PREVIEW_BASES.map((base) => (
            <span key={base}>{`${base}${modifier}`}</span>
          ))}
        </div>
      </div>
    </section>
  );
}
