import { Check, Palette } from "lucide-react";
import { THEME_PRESETS, type ThemeId } from "@/theme";

interface ThemePickerProps {
  activeThemeId: ThemeId;
  onSelect: (themeId: ThemeId) => void;
}

export function ThemePicker({ activeThemeId, onSelect }: ThemePickerProps) {
  return (
    <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5">
      <div className="mb-4 flex items-center gap-2">
        <Palette className="h-4 w-4 text-[var(--sl-link)]" />
        <div>
          <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
            Appearance &amp; theme
          </h2>
          <p className="text-xs text-[var(--sl-text-muted)]">
            Slack-inspired desktop color palettes persisted locally
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {THEME_PRESETS.map((preset) => {
          const active = preset.id === activeThemeId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelect(preset.id)}
              className="flex flex-col gap-2.5 rounded-lg border p-3 text-left transition-colors"
              style={{
                borderColor: active ? "var(--sl-link)" : "var(--sl-canvas-border)",
                backgroundColor: "var(--sl-canvas-bg)",
              }}
            >
              {/* Mini Slack layout swatch preview */}
              <div
                className="flex h-12 w-full overflow-hidden rounded border"
                style={{ borderColor: preset.tokens.canvasBorder }}
              >
                <div className="w-3" style={{ backgroundColor: preset.tokens.railBg }} />
                <div
                  className="flex w-12 flex-col gap-1 p-1.5"
                  style={{ backgroundColor: preset.tokens.sidebarBg }}
                >
                  <div
                    className="h-1.5 w-7 rounded-sm"
                    style={{ backgroundColor: preset.tokens.sidebarActiveBg }}
                  />
                  <div
                    className="h-1 w-6 rounded-sm opacity-60"
                    style={{ backgroundColor: preset.tokens.sidebarTextMuted }}
                  />
                  <div
                    className="h-1 w-5 rounded-sm opacity-45"
                    style={{ backgroundColor: preset.tokens.sidebarTextMuted }}
                  />
                </div>
                <div
                  className="flex flex-1 flex-col justify-between p-1.5"
                  style={{ backgroundColor: preset.tokens.canvasBg }}
                >
                  <div
                    className="h-1.5 w-16 rounded-sm opacity-75"
                    style={{ backgroundColor: preset.tokens.textPrimary }}
                  />
                  <div className="flex items-center justify-between">
                    <div
                      className="h-2 w-14 rounded-sm"
                      style={{ backgroundColor: preset.tokens.composerBg }}
                    />
                    <div
                      className="h-2 w-4 rounded-sm"
                      style={{ backgroundColor: preset.tokens.accent }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[var(--sl-text-primary)]">
                    {preset.name}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--sl-text-muted)]">
                    {preset.description}
                  </p>
                </div>
                {active && (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--sl-link)] text-white">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
