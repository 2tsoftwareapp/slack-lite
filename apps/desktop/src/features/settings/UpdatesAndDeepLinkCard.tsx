import { useForm } from "@tanstack/react-form";
import { CheckCircle2, Download, Link2, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { deepLinkFormSchema, navigateToDeepLink, parseSlackDeepLink } from "@/lib/deepLink";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { UpdateCheckResult, UpdateProgressEvent } from "@/types";

/** Settings card for in-app Auto-Updater (download, install & restart) and slack:// Deep Link handler. */
export function UpdatesAndDeepLinkCard() {
  const [updateState, setUpdateState] = useState<{
    checking: boolean;
    installing: boolean;
    result: UpdateCheckResult | null;
    progress: UpdateProgressEvent | null;
    error: string | null;
  }>({ checking: false, installing: false, result: null, progress: null, error: null });

  const [deepLinkMsg, setDeepLinkMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | null = null;
    void tauriApi
      .onUpdateProgress((progress) => {
        if (active) setUpdateState((p) => ({ ...p, progress }));
      })
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {});
    return () => {
      active = false;
      try {
        unlisten?.();
      } catch {
        // Non-Tauri browser preview environment.
      }
    };
  }, []);

  const handleCheckUpdates = async () => {
    setUpdateState((p) => ({ ...p, checking: true, result: null, error: null }));
    try {
      const result = await tauriApi.checkForUpdates();
      setUpdateState((p) => ({ ...p, checking: false, result, error: null }));
    } catch (err) {
      setUpdateState((p) => ({
        ...p,
        checking: false,
        error: err instanceof Error ? err.message : "Could not check for updates.",
      }));
    }
  };

  const handleInstallUpdate = async () => {
    setUpdateState((p) => ({
      ...p,
      installing: true,
      error: null,
      progress: { status: "downloading", downloaded: 0, total: null, percent: 0 },
    }));
    try {
      await tauriApi.installUpdate();
    } catch (err) {
      setUpdateState((p) => ({
        ...p,
        installing: false,
        progress: null,
        error: err instanceof Error ? err.message : "Update installation failed.",
      }));
    }
  };

  const form = useForm({
    defaultValues: { url: "" },
    validators: { onSubmit: deepLinkFormSchema },
    onSubmit: async ({ value }) => {
      setDeepLinkMsg(null);
      const target = parseSlackDeepLink(value.url);
      if (!target) return;
      const s = useAppStore.getState();
      const ok = await navigateToDeepLink(target, {
        activeWorkspaceId: s.activeWorkspaceId,
        setActivePanel: s.setActivePanel,
        setRailView: s.setRailView,
        setHomeSubView: s.setHomeSubView,
        setSearchOpen: s.setSearchOpen,
        selectWorkspace: s.selectWorkspace,
        selectChannel: s.selectChannel,
        openSearchHit: s.openSearchHit,
      });
      if (ok) form.reset();
      else setDeepLinkMsg("No matching workspace or channel found for that link.");
    },
  });

  const progressLabel =
    updateState.progress?.status === "restarting"
      ? "Restarting Slack Lite…"
      : updateState.progress?.status === "installing"
        ? "Installing signed update…"
        : `Downloading update${updateState.progress?.percent != null ? ` (${updateState.progress.percent}%)` : "…"}`;

  return (
    <section
      data-updates-deeplink-card="true"
      className="space-y-4 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      {/* In-app Auto-Updater */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <Download className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sl-link)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
              Auto-updates &amp; signed installers
            </h2>
            <p className="mt-0.5 text-xs text-[var(--sl-text-muted)]">
              Downloads, verifies signature, installs in-app, and restarts Slack Lite automatically.
            </p>
          </div>
        </div>
        <button
          type="button"
          data-check-updates-btn="true"
          disabled={updateState.checking || updateState.installing}
          onClick={() => void handleCheckUpdates()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
        >
          {updateState.checking ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Check for updates
        </button>
      </div>

      {updateState.error && (
        <p className="rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3 py-2 text-xs text-[var(--sl-danger-text)]">
          {updateState.error}
        </p>
      )}

      {updateState.result && (
        <div
          data-update-check-result="true"
          className="space-y-2.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3.5 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-semibold text-[var(--sl-text-primary)]">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0"
                  style={{
                    color: updateState.result.updateAvailable
                      ? "var(--sl-link)"
                      : "var(--sl-presence-online)",
                  }}
                />
                {updateState.result.updateAvailable
                  ? `Update available: v${updateState.result.latestVersion} (current v${updateState.result.currentVersion})`
                  : `You're up to date (v${updateState.result.currentVersion})`}
              </p>
              {updateState.result.releaseNotes && (
                <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--sl-text-muted)]">
                  {updateState.result.releaseNotes}
                </p>
              )}
            </div>
            {updateState.result.updateAvailable && (
              <button
                type="button"
                data-install-update-btn="true"
                disabled={updateState.installing}
                onClick={() => void handleInstallUpdate()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-50"
              >
                {updateState.installing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {updateState.installing ? "Updating…" : "Update & restart"}
              </button>
            )}
          </div>

          {updateState.installing && updateState.progress && (
            <div data-update-progress-bar="true" className="space-y-1">
              <p className="text-[11px] text-[var(--sl-text-secondary)]">{progressLabel}</p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--sl-canvas-border)]">
                <div
                  className="h-full rounded-full bg-[var(--sl-accent)] transition-all"
                  style={{ width: `${updateState.progress.percent ?? 35}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Deep Link Handler (slack://) */}
      <div className="border-t border-[var(--sl-canvas-border)] pt-4">
        <div className="mb-2 flex items-center gap-2">
          <Link2 className="h-3.5 w-3.5 text-[var(--sl-link)]" />
          <div>
            <h3 className="text-xs font-semibold text-[var(--sl-text-primary)]">
              Deep link handler (<code className="font-mono">slack://</code>)
            </h3>
            <p className="text-[11px] text-[var(--sl-text-muted)]">
              Registered for <code className="font-mono">slack://</code> &amp;{" "}
              <code className="font-mono">slacklite://</code> URLs — or paste any Slack link to jump
              directly.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void form.handleSubmit();
          }}
          className="flex items-start gap-2"
        >
          <form.Field name="url">
            {(field) => (
              <div className="min-w-0 flex-1">
                <input
                  data-deeplink-input="true"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="slack://channel?team=T123&id=C456 or https://team.slack.com/archives/…"
                  className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
                />
                {field.state.meta.errors[0] && (
                  <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">
                    {typeof field.state.meta.errors[0] === "string"
                      ? field.state.meta.errors[0]
                      : (field.state.meta.errors[0] as { message?: string }).message}
                  </p>
                )}
              </div>
            )}
          </form.Field>
          <button
            type="submit"
            data-deeplink-open-btn="true"
            className="shrink-0 rounded-md bg-[var(--sl-accent)] px-3 py-1.5 text-xs font-medium text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
          >
            Open link
          </button>
        </form>
        {deepLinkMsg && (
          <p className="mt-1.5 text-[11px] text-[var(--sl-danger-text)]">{deepLinkMsg}</p>
        )}
      </div>
    </section>
  );
}
