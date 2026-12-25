import { Activity, Database, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { cn } from "@/components/ui";

export function SettingsView() {
  const {
    workspaces,
    sessionStatus,
    metrics,
    refreshMetrics,
    validateActiveSession,
    disconnectWorkspace,
    setActivePanel,
  } = useAppStore();

  const underBudget = !metrics || metrics.rssMb < metrics.targetMb;

  return (
    <div className="flex flex-1 flex-col overflow-y-auto bg-[#14171A] px-8 py-8">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-[#ECEEF0]">Diagnostics & connections</h1>
            <p className="text-xs text-[#8A939E]">
              Live Milestone 1 memory telemetry, local cache stats, and OS Keychain sessions
            </p>
          </div>
          {workspaces.length > 0 && (
            <button
              type="button"
              onClick={() => setActivePanel("messages")}
              className="rounded-md border border-[#2B313A] bg-[#1B2026] px-3 py-1.5 text-xs text-[#CFD5DD] hover:bg-[#232931]"
            >
              Back to messages
            </button>
          )}
        </div>

        {/* Memory & Cache telemetry */}
        <section className="rounded-lg border border-[#262C34] bg-[#191D22] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#34D399]" />
              <h2 className="text-sm font-medium text-[#ECEEF0]">Runtime footprint</h2>
            </div>
            <button
              type="button"
              onClick={() => void refreshMetrics()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2B313A] bg-[#14171A] px-2.5 py-1 text-xs text-[#CFD5DD] hover:bg-[#232931]"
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
                highlight={underBudget ? "ok" : "warn"}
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
            <p className="text-xs text-[#8A939E]">Metrics unavailable outside Tauri runtime.</p>
          )}
        </section>

        {/* Connected workspaces */}
        <section className="rounded-lg border border-[#262C34] bg-[#191D22] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#34D399]" />
              <h2 className="text-sm font-medium text-[#ECEEF0]">Connected workspaces</h2>
            </div>
            <button
              type="button"
              onClick={() => void validateActiveSession()}
              className="rounded-md border border-[#2B313A] bg-[#14171A] px-2.5 py-1 text-xs text-[#CFD5DD] hover:bg-[#232931]"
            >
              Validate active session
            </button>
          </div>

          {sessionStatus && (
            <div className="mb-3 rounded-md border border-[#262C34] bg-[#14171A] px-3 py-2 text-xs text-[#B8C0CA]">
              Active session status:{" "}
              <span
                className={cn(
                  "font-mono font-semibold",
                  sessionStatus.health === "valid" ? "text-[#6EE7B7]" : "text-[#FCA5A5]",
                )}
              >
                {sessionStatus.health}
              </span>
              {sessionStatus.message ? ` — ${sessionStatus.message}` : ""}
            </div>
          )}

          {workspaces.length === 0 ? (
            <p className="text-xs text-[#8A939E]">No connected workspaces.</p>
          ) : (
            <div className="space-y-2">
              {workspaces.map((ws) => (
                <div
                  key={ws.id}
                  className="flex items-center justify-between rounded-md border border-[#2A3039] bg-[#14171A] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-[#ECEEF0]">{ws.name}</p>
                    <p className="font-mono text-[11px] text-[#7D8694]">
                      {ws.id}
                      {ws.userName ? ` · @${ws.userName}` : ""}
                      {ws.sourceBrowser ? ` · ${ws.sourceBrowser}/${ws.sourceProfile ?? ""}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void disconnectWorkspace(ws.id)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#4D282C] bg-[#241618] px-2.5 py-1.5 text-xs text-[#FCA5A5] hover:bg-[#321C1F]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Disconnect
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="flex items-center gap-2 text-[11px] text-[#7D8694]">
          <Database className="h-3.5 w-3.5" />
          <span>Disconnecting removes OS Keychain tokens and purges all SQLite rows for that workspace.</span>
        </div>
      </div>
    </div>
  );
}

function MetricBox({
  label,
  value,
  sub,
  highlight,
}: {
  label: string;
  value: string;
  sub: string;
  highlight?: "ok" | "warn";
}) {
  return (
    <div className="rounded-md border border-[#282E37] bg-[#14171A] p-3">
      <p className="text-[11px] text-[#8A939E]">{label}</p>
      <p
        className={cn(
          "mt-1 font-mono text-base font-semibold",
          highlight === "ok"
            ? "text-[#6EE7B7]"
            : highlight === "warn"
              ? "text-[#FBBF24]"
              : "text-[#ECEEF0]",
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[10px] text-[#757E8A]">{sub}</p>
    </div>
  );
}
