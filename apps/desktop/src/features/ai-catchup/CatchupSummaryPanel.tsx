import { Check, Copy, Loader2, RefreshCw, Settings, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { tauriApi } from "@/services/tauri";
import type { AiCatchupInputMessage, AiCatchupSummary } from "@/types";
import { buildOfflineExtractiveSummary, loadAiCatchupConfig } from "./aiCatchupStore";

interface CatchupSummaryPanelProps {
  scopeLabel: string;
  messages: AiCatchupInputMessage[];
  onOpenSettings: () => void;
  onClose: () => void;
}

/** Modal card summarizing recent channel or thread messages via Local/BYOK AI (or offline digest). */
export function CatchupSummaryPanel({
  scopeLabel,
  messages,
  onOpenSettings,
  onClose,
}: CatchupSummaryPanelProps) {
  const [state, setState] = useState<{
    loading: boolean;
    summary: AiCatchupSummary | null;
    error: string | null;
    copied: boolean;
  }>({ loading: true, summary: null, error: null, copied: false });

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  const runSummary = async () => {
    setState((p) => ({ ...p, loading: true, error: null }));
    const cfg = loadAiCatchupConfig();
    if (!cfg.enabled) {
      setState({
        loading: false,
        summary: buildOfflineExtractiveSummary(scopeLabel, messages),
        error: null,
        copied: false,
      });
      return;
    }
    try {
      const summary = await tauriApi.summarizeMessagesAi({
        provider: cfg.provider,
        baseUrl: cfg.baseUrl,
        model: cfg.model,
        apiKey: cfg.apiKey || null,
        scopeLabel,
        messages,
      });
      setState({ loading: false, summary, error: null, copied: false });
    } catch (err) {
      setState({
        loading: false,
        summary: buildOfflineExtractiveSummary(scopeLabel, messages),
        error: err instanceof Error ? err.message : String(err),
        copied: false,
      });
    }
  };

  useEffect(() => {
    void runSummary();
  }, [scopeLabel]);

  const copySummary = () => {
    if (!state.summary) return;
    const text = [
      state.summary.headline,
      ...state.summary.bullets.map((b) => `- ${b}`),
      ...(state.summary.actionItems.length > 0
        ? ["", "Action items:", ...state.summary.actionItems.map((a) => `- [ ] ${a}`)]
        : []),
    ].join("\n");
    void navigator.clipboard?.writeText(text);
    setState((p) => ({ ...p, copied: true }));
    window.setTimeout(() => setState((p) => ({ ...p, copied: false })), 1500);
  };

  return (
    <div
      data-ai-catchup-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--sl-link)]" />
            <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">
              Catch up · {scopeLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5 text-xs">
          {state.error && (
            <div className="rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3 py-2 text-[11px] text-[var(--sl-danger-text)]">
              AI endpoint error ({state.error}) — showing offline digest instead.
            </div>
          )}

          {state.loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-[var(--sl-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating catch-up summary…
            </div>
          ) : state.summary ? (
            <>
              <div>
                <p
                  data-ai-summary-headline="true"
                  className="text-sm font-semibold text-[var(--sl-text-primary)]"
                >
                  {state.summary.headline}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--sl-text-muted)]">
                  {state.summary.modelUsed} · {state.summary.messageCount} messages
                </p>
              </div>

              {state.summary.bullets.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
                    Key takeaways
                  </h3>
                  <ul className="list-disc space-y-1 pl-5 text-[var(--sl-text-secondary)]">
                    {state.summary.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}

              {state.summary.actionItems.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
                    Action items
                  </h3>
                  <ul className="space-y-1 text-[var(--sl-text-primary)]">
                    {state.summary.actionItems.map((a, i) => (
                      <li
                        key={i}
                        className="rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5"
                      >
                        {a}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--sl-canvas-border)] px-5 py-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--sl-link)] hover:underline"
          >
            <Settings className="h-3.5 w-3.5" />
            Configure Local / BYOK AI
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copySummary}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              {state.copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {state.copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={() => void runSummary()}
              disabled={state.loading}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--sl-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${state.loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
