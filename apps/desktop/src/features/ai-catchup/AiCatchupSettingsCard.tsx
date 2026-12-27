import { useForm } from "@tanstack/react-form";
import { Check, Sparkles } from "lucide-react";
import { useState } from "react";
import { cn } from "@/components/ui";
import type { AiCatchupProvider } from "@/types";
import {
  AI_PROVIDER_PRESETS,
  aiCatchupConfigSchema,
  loadAiCatchupConfig,
  saveAiCatchupConfig,
} from "./aiCatchupStore";

/** Opt-in Local (Ollama / LM Studio) or BYOK (OpenAI / Gemini) AI Catch-up settings card. */
export function AiCatchupSettingsCard() {
  const [saved, setSaved] = useState(false);

  const form = useForm({
    defaultValues: loadAiCatchupConfig(),
    validators: { onSubmit: aiCatchupConfigSchema },
    onSubmit: ({ value }) => {
      saveAiCatchupConfig(value);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    },
  });

  return (
    <section
      data-ai-catchup-settings="true"
      className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--sl-link)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
              Local / BYOK AI Catch-up (Optional)
            </h2>
            <p className="text-xs text-[var(--sl-text-muted)]">
              Summarize channels &amp; threads via your own Ollama, LM Studio, OpenAI, or Gemini
              endpoint. Zero cloud backend.
            </p>
          </div>
        </div>
        {saved && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--sl-presence-online)]">
            <Check className="h-3.5 w-3.5" />
            Saved
          </span>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
        className="space-y-3"
      >
        <form.Field name="enabled">
          {(field) => (
            <label className="flex cursor-pointer items-center justify-between rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-2 text-xs">
              <span className="font-medium text-[var(--sl-text-primary)]">
                Enable AI Catch-up summaries
              </span>
              <input
                type="checkbox"
                data-ai-enable-toggle="true"
                checked={field.state.value}
                onChange={(e) => field.handleChange(e.target.checked)}
                className="h-4 w-4 accent-[var(--sl-accent)]"
              />
            </label>
          )}
        </form.Field>

        <form.Field name="provider">
          {(field) => (
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-[var(--sl-text-secondary)]">
                Provider
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(AI_PROVIDER_PRESETS) as AiCatchupProvider[]).map((pid) => {
                  const preset = AI_PROVIDER_PRESETS[pid];
                  return (
                    <button
                      key={pid}
                      type="button"
                      data-ai-provider-btn={pid}
                      onClick={() => {
                        field.handleChange(pid);
                        form.setFieldValue("baseUrl", preset.defaultUrl);
                        form.setFieldValue("model", preset.defaultModel);
                      }}
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                        field.state.value === pid
                          ? "border-[var(--sl-link)] bg-[var(--sl-badge-bg)] text-[var(--sl-text-primary)]"
                          : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </form.Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <form.Field name="baseUrl">
            {(field) => (
              <label className="space-y-1 text-[11px] text-[var(--sl-text-secondary)]">
                <span>Endpoint Base URL</span>
                <input
                  data-ai-url-input="true"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)]"
                />
              </label>
            )}
          </form.Field>

          <form.Field name="model">
            {(field) => (
              <label className="space-y-1 text-[11px] text-[var(--sl-text-secondary)]">
                <span>Model Name</span>
                <input
                  data-ai-model-input="true"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)]"
                />
              </label>
            )}
          </form.Field>
        </div>

        <form.Field name="apiKey">
          {(field) => (
            <label className="block space-y-1 text-[11px] text-[var(--sl-text-secondary)]">
              <span>API Key (optional for local Ollama / LM Studio)</span>
              <input
                type="password"
                data-ai-key-input="true"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="sk-… or Gemini key (never sent to SlackLite servers)"
                className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)]"
              />
            </label>
          )}
        </form.Field>

        <div className="flex justify-end">
          <button
            type="submit"
            data-ai-save-btn="true"
            className="rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
          >
            Save AI settings
          </button>
        </div>
      </form>
    </section>
  );
}
