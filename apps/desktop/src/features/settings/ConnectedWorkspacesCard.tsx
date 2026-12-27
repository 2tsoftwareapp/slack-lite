import { Database, LogOut, ShieldCheck } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";

export function ConnectedWorkspacesCard() {
  const { workspaces, sessionStatus, validateActiveSession, disconnectWorkspace } = useAppStore();

  return (
    <>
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
    </>
  );
}
