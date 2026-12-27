import { Globe } from "lucide-react";
import { cn } from "@/components/ui";
import { useI18n } from "@/lib/i18n/i18nStore";
import { SUPPORTED_LOCALES } from "@/lib/i18n/translations";

/** Language & Region selector card (English, Vietnamese, Japanese) in Settings. */
export function LanguageSettingsCard() {
  const { locale, setLocale, t } = useI18n();

  return (
    <section
      data-i18n-settings="true"
      className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      <div className="mb-3 flex items-center gap-2">
        <Globe className="h-4 w-4 text-[var(--sl-link)]" />
        <div>
          <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
            {t("settings.language.title")}
          </h2>
          <p className="text-xs text-[var(--sl-text-muted)]">{t("settings.language.desc")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {SUPPORTED_LOCALES.map((loc) => {
          const active = locale === loc.id;
          return (
            <button
              key={loc.id}
              type="button"
              data-i18n-locale-btn={loc.id}
              aria-pressed={active}
              onClick={() => setLocale(loc.id)}
              className={cn(
                "flex flex-col items-start rounded-md border px-3 py-2 text-left transition-colors",
                active
                  ? "border-[var(--sl-link)] bg-[var(--sl-badge-bg)] text-[var(--sl-text-primary)]"
                  : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]",
              )}
            >
              <span className="text-xs font-semibold">{loc.nativeLabel}</span>
              <span className="text-[10.5px] text-[var(--sl-text-muted)]">{loc.englishLabel}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
