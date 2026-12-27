import { Activity, Database, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { ComposerSettingsCard } from "./ComposerSettingsCard";
import { CustomEmojiSettingsCard } from "./CustomEmojiSettingsCard";
import { AiCatchupSettingsCard } from "@/features/ai-catchup/AiCatchupSettingsCard";
import { A11ySettingsCard } from "@/features/a11y/A11ySettingsCard";
import { LanguageSettingsCard } from "./LanguageSettingsCard";
import { StorageControlsCard } from "./StorageControlsCard";
import { NotificationSettingsCard } from "./NotificationSettingsCard";
import { QuickReactionsSettingsCard } from "./QuickReactionsSettingsCard";
import { SkinToneSettingsCard } from "./SkinToneSettingsCard";
import { ThemePicker } from "./ThemePicker";
import { TraySettingsCard } from "./TraySettingsCard";
import { UpdatesAndDeepLinkCard } from "./UpdatesAndDeepLinkCard";

export function SettingsView() {
  const {
    workspaces,
    sessionStatus,
    metrics,
    themeId,
    messageDensity,
    setThemeId,
    setMessageDensity,
    refreshMetrics,
    validateActiveSession,
    disconnectWorkspace,
    setActivePanel,
  } = useAppStore();

  const underBudget = !metrics || metrics.rssMb < metrics.targetMb;

  return (
    <div className="flex flex-1 flex-col overflow-y-auto bg-[var(--sl-canvas-bg)] px-8 py-8">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-[var(--sl-text-primary)]">
              Preferences &amp; diagnostics
            </h1>
            <p className="text-xs text-[var(--sl-text-muted)]">
              Slack themes, live memory telemetry, local cache stats, and workspace sessions
            </p>
          </div>
          {workspaces.length > 0 && (
            <button
              type="button"
              onClick={() => setActivePanel("messages")}
              className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Back to messages
            </button>
          )}
        </div>

        <ThemePicker activeThemeId={themeId} onSelect={setThemeId} />

        <NotificationSettingsCard />

        <TraySettingsCard />

        <UpdatesAndDeepLinkCard />

        <ComposerSettingsCard />

        <QuickReactionsSettingsCard />

        <SkinToneSettingsCard />

        <CustomEmojiSettingsCard />

        <AiCatchupSettingsCard />

        <A11ySettingsCard />

        <LanguageSettingsCard />

        <StorageControlsCard />

        {/* Message display density (Cozy vs Compact IRC-style) */}
        <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
                Message display
              </h2>
              <p className="text-xs text-[var(--sl-text-muted)]">
                Choose Cozy (avatars) or Compact (inline timestamps &amp; dense feed)
              </p>
            </div>
            <div className="inline-flex rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-0.5 text-xs">
              {(["cozy", "compact"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setMessageDensity(mode)}
                  className={`rounded px-3 py-1 font-medium capitalize transition-colors ${
                    messageDensity === mode
                      ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                      : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Memory & Cache telemetry */}
        <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--sl-presence-online)]" />
              <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
                Runtime footprint
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void refreshMetrics()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <RefreshCw className="h-3 w-3" />
              Measure now
            </button>
          </div>

          {metrics ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <MetricBox
                label="Process RSS"
                value={`${metrics.rssMb.toFixed(1)} MB`}
                sub={`Target < ${metrics.targetMb} MB`}
                tone={underBudget ? "ok" : "warn"}
              />
              <MetricBox
                label="Provider mode"
                value={metrics.providerMode === "browser_session" ? "Local session" : "OAuth"}
                sub="SlackProvider trait"
              />
              <MetricBox
                label="Conversations"
                value={String(metrics.conversationCount)}
                sub="SQLite cached"
              />
              <MetricBox
                label="Messages"
                value={String(metrics.cachedMessageCount)}
                sub="SQLite cached"
              />
            </div>
          ) : (
            <p className="text-xs text-[var(--sl-text-muted)]">
              Metrics unavailable outside Tauri runtime.
            </p>
          )}
        </section>

        {/* Connected workspaces */}
        <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--sl-presence-online)]" />
              <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
                Connected workspaces
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void validateActiveSession()}
              className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Validate active session
            </button>
          </div>

          {sessionStatus && (
            <div className="mb-3 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-2 text-xs text-[var(--sl-text-secondary)]">
              Active session status:{" "}
              <span
                className="font-mono font-semibold"
                style={{
                  color:
                    sessionStatus.health === "valid"
                      ? "var(--sl-presence-online)"
                      : "var(--sl-danger-text)",
                }}
              >
                {sessionStatus.health}
              </span>
              {sessionStatus.message ? ` — ${sessionStatus.message}` : ""}
            </div>
          )}

          {workspaces.length === 0 ? (
            <p className="text-xs text-[var(--sl-text-muted)]">No connected workspaces.</p>
          ) : (
            <div className="space-y-2">
              {workspaces.map((ws) => (
                <div
                  key={ws.id}
                  className="flex items-center justify-between rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-[var(--sl-text-primary)]">{ws.name}</p>
                    <p className="font-mono text-[11px] text-[var(--sl-text-muted)]">
                      {ws.id}
                      {ws.userName ? ` · @${ws.userName}` : ""}
                      {ws.sourceBrowser ? ` · ${ws.sourceBrowser}/${ws.sourceProfile ?? ""}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void disconnectWorkspace(ws.id)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-danger-text)]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Disconnect
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="flex items-center gap-2 text-[11px] text-[var(--sl-text-muted)]">
          <Database className="h-3.5 w-3.5" />
          <span>
            Disconnecting removes stored credentials and purges all SQLite rows for that workspace.
          </span>
        </div>
      </div>
    </div>
  );
}

function MetricBox({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "ok" | "warn";
}) {
  return (
    <div className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3">
      <p className="text-[11px] text-[var(--sl-text-muted)]">{label}</p>
      <p
        className="mt-1 font-mono text-base font-semibold"
        style={{
          color:
            tone === "ok"
              ? "var(--sl-presence-online)"
              : tone === "warn"
                ? "var(--sl-presence-warn)"
                : "var(--sl-text-primary)",
        }}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[10px] text-[var(--sl-text-muted)]">{sub}</p>
    </div>
  );
}
