import { Accessibility, Contrast, PauseCircle, Sparkles, Volume2 } from "lucide-react";
import { useAccessibilityStore } from "@/lib/accessibilityStore";
import { useI18n } from "@/lib/i18n/i18nStore";

/** Accessibility settings card: Reduce motion, Pause GIFs, High contrast, and Screen-reader announcements. */
export function A11ySettingsCard() {
  const { t } = useI18n();
  const {
    reduceMotion,
    pauseAnimatedGifs,
    highContrast,
    screenReaderAnnouncements,
    updatePrefs,
    announce,
  } = useAccessibilityStore();

  const rows = [
    {
      id: "reduce-motion",
      testAttr: "data-a11y-reduce-motion-toggle",
      icon: Sparkles,
      title: "Reduce motion",
      desc: "Disables UI animations, transitions, and smooth scrolling across SlackLite.",
      checked: reduceMotion,
      onChange: (checked: boolean) =>
        updatePrefs({ reduceMotion: checked, ...(checked ? { pauseAnimatedGifs: true } : {}) }),
    },
    {
      id: "pause-gifs",
      testAttr: "data-a11y-pause-gifs-toggle",
      icon: PauseCircle,
      title: "Pause animated GIFs",
      desc: "Prevents inline GIFs from auto-playing until you explicitly click Play.",
      checked: pauseAnimatedGifs || reduceMotion,
      onChange: (checked: boolean) => updatePrefs({ pauseAnimatedGifs: checked }),
    },
    {
      id: "high-contrast",
      testAttr: "data-a11y-high-contrast-toggle",
      icon: Contrast,
      title: "High-contrast mode",
      desc: "Strengthens borders, focus rings, link visibility, and text contrast.",
      checked: highContrast,
      onChange: (checked: boolean) => updatePrefs({ highContrast: checked }),
    },
    {
      id: "screen-reader",
      testAttr: "data-a11y-sr-toggle",
      icon: Volume2,
      title: "Screen-reader announcements",
      desc: "Announces channel switches and status updates via WCAG ARIA live regions.",
      checked: screenReaderAnnouncements,
      onChange: (checked: boolean) => updatePrefs({ screenReaderAnnouncements: checked }),
    },
  ];

  return (
    <section
      data-a11y-settings="true"
      aria-labelledby="a11y-settings-heading"
      className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Accessibility className="h-4 w-4 text-[var(--sl-link)]" />
          <div>
            <h2
              id="a11y-settings-heading"
              className="text-sm font-semibold text-[var(--sl-text-primary)]"
            >
              {t("settings.a11y.title")}
            </h2>
            <p className="text-xs text-[var(--sl-text-muted)]">{t("settings.a11y.desc")}</p>
          </div>
        </div>
        <button
          type="button"
          data-a11y-test-announce="true"
          onClick={() => announce("SlackLite accessibility announcements are active", "polite")}
          className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          Test announcement
        </button>
      </div>

      <div className="space-y-2">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <label
              key={row.id}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-2.5"
            >
              <div className="flex items-start gap-2.5">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sl-text-muted)]" />
                <div>
                  <p className="text-xs font-medium text-[var(--sl-text-primary)]">{row.title}</p>
                  <p className="text-[11px] text-[var(--sl-text-muted)]">{row.desc}</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={row.checked}
                onChange={(e) => row.onChange(e.target.checked)}
                {...{ [row.testAttr]: "true" }}
                className="h-4 w-4 shrink-0 accent-[var(--sl-accent)]"
              />
            </label>
          );
        })}
      </div>
    </section>
  );
}
