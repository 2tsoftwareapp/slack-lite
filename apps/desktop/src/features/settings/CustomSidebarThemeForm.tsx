import { useForm } from "@tanstack/react-form";
import { Paintbrush, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { extractSidebarSwatches, slackSidebarThemeSchema } from "@/theme";

const SLACK_THEME_PLACEHOLDER = "#3F0E40,#350D36,#1164A3,#FFFFFF,#350D36,#FFFFFF,#2BAC76,#CD2553";

export function CustomSidebarThemeForm() {
  const customSidebarTheme = useAppStore((s) => s.customSidebarTheme);
  const setCustomSidebarTheme = useAppStore((s) => s.setCustomSidebarTheme);
  const resetCustomSidebarTheme = useAppStore((s) => s.resetCustomSidebarTheme);

  const form = useForm({
    defaultValues: { hexList: customSidebarTheme },
    onSubmit: ({ value }) => {
      setCustomSidebarTheme(value.hexList);
    },
  });

  useEffect(() => {
    form.setFieldValue("hexList", customSidebarTheme);
  }, [customSidebarTheme, form]);

  const swatches = extractSidebarSwatches(customSidebarTheme);

  return (
    <form
      className="space-y-2.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3.5 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Paintbrush className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sl-link)]" />
          <div>
            <p className="text-xs font-medium text-[var(--sl-text-primary)]">
              Custom Slack sidebar theme import
            </p>
            <p className="text-[11px] text-[var(--sl-text-muted)]">
              Paste 8 or 10 comma-separated #RRGGBB hex values copied from Slack Preferences →
              Themes
            </p>
          </div>
        </div>
        {customSidebarTheme && (
          <button
            type="button"
            onClick={resetCustomSidebarTheme}
            className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-1 text-[11px] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <RotateCcw className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      <form.Field
        name="hexList"
        validators={{ onChange: slackSidebarThemeSchema, onSubmit: slackSidebarThemeSchema }}
      >
        {(field) => {
          const firstError = field.state.meta.errors[0];
          const errorMsg =
            typeof firstError === "string"
              ? firstError
              : (firstError as { message?: string } | undefined)?.message;
          return (
            <div className="space-y-1.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="Custom Slack sidebar hex colors"
                  placeholder={SLACK_THEME_PLACEHOLDER}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  onBlur={field.handleBlur}
                  className="min-w-0 flex-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-md bg-[var(--sl-accent)] px-3 py-1.5 text-xs font-medium text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
                >
                  Apply
                </button>
              </div>
              {errorMsg && (
                <p role="alert" className="text-[11px] text-[var(--sl-danger-text)]">
                  {errorMsg}
                </p>
              )}
            </div>
          );
        }}
      </form.Field>

      {swatches.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {swatches.map((hex, i) => (
            <span
              key={`${hex}-${i}`}
              title={hex}
              className="h-4 w-4 rounded-sm border border-[var(--sl-canvas-border)]"
              style={{ backgroundColor: hex }}
            />
          ))}
          <span className="ml-1 text-[11px] text-[var(--sl-text-muted)]">
            Active ({swatches.length} colors)
          </span>
        </div>
      )}
    </form>
  );
}
