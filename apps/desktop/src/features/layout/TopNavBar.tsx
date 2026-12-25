import { Activity, Loader2, Palette, Search, Settings } from "lucide-react";
import { useActiveIpcCount } from "@/hooks/useAsyncAction";
import { useAppStore } from "@/stores/useAppStore";
import { KEYS, formatShortcut } from "@/lib/keyboard";
import { THEME_PRESETS } from "@/theme";

export function TopNavBar() {
  const {
    workspaces,
    activeWorkspaceId,
    activePanel,
    metrics,
    themeId,
    setThemeId,
    setSearchOpen,
    setActivePanel,
  } = useAppStore();

  const activeIpcCount = useActiveIpcCount();
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  const searchShortcut = formatShortcut({ key: KEYS.K, mod: true });
  const rssMb = metrics?.rssMb ?? null;
  const underBudget = rssMb === null || rssMb < (metrics?.targetMb ?? 200);

  const cycleTheme = () => {
    const idx = THEME_PRESETS.findIndex((t) => t.id === themeId);
    const next = THEME_PRESETS[(idx + 1) % THEME_PRESETS.length];
    setThemeId(next.id);
  };

  return (
    <header className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--sl-topbar-border)] bg-[var(--sl-topbar-bg)] px-3 text-[var(--sl-topbar-text)]">
      <div className="flex w-44 items-center gap-2">
        <span className="text-xs font-semibold tracking-tight opacity-90">SlackLite</span>
        {activeIpcCount > 0 && (
          <span
            title={`${activeIpcCount} background Rust request${activeIpcCount === 1 ? "" : "s"} in flight`}
            className="inline-flex items-center gap-1 rounded bg-[var(--sl-topbar-search-bg)] px-1.5 py-0.5 text-[10px] opacity-85"
          >
            <Loader2 className="h-2.5 w-2.5 animate-spin" />
            {activeIpcCount > 1 ? `Syncing (${activeIpcCount})` : "Syncing"}
          </span>
        )}
      </div>

      {/* Centered Slack-style search bar */}
      <button
        type="button"
        disabled={!activeWorkspace}
        onClick={() => {
          if (activePanel !== "messages") setActivePanel("messages");
          setSearchOpen(true);
        }}
        className="flex h-7 w-full max-w-lg items-center justify-between rounded-md bg-[var(--sl-topbar-search-bg)] px-3 text-xs text-[var(--sl-topbar-text)]/85 transition-colors hover:bg-[var(--sl-topbar-search-hover)] disabled:opacity-40"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="h-3.5 w-3.5 shrink-0 opacity-75" />
          <span className="truncate">
            {activeWorkspace ? `Search ${activeWorkspace.name}` : "Connect a Slack workspace"}
          </span>
        </span>
        <kbd className="ml-2 shrink-0 rounded bg-black/20 px-1.5 py-0.5 font-mono text-[10px] opacity-80">
          {searchShortcut}
        </kbd>
      </button>

      {/* Right telemetry + quick theme + settings */}
      <div className="flex w-44 items-center justify-end gap-1.5">
        {rssMb !== null && (
          <button
            type="button"
            title={`Process RAM: ${rssMb.toFixed(1)} MB (target < ${metrics?.targetMb ?? 200} MB)`}
            onClick={() => setActivePanel("settings")}
            className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[11px] bg-[var(--sl-topbar-search-bg)] hover:bg-[var(--sl-topbar-search-hover)]"
            style={{
              color: underBudget ? "var(--sl-presence-online)" : "var(--sl-presence-warn)",
            }}
          >
            <Activity className="h-3 w-3" />
            <span>{Math.round(rssMb)} MB</span>
          </button>
        )}

        <button
          type="button"
          title="Switch Slack theme"
          onClick={cycleTheme}
          className="rounded p-1.5 opacity-80 transition-opacity hover:bg-[var(--sl-topbar-search-bg)] hover:opacity-100"
        >
          <Palette className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title="Diagnostics & preferences"
          onClick={() => setActivePanel(activePanel === "settings" ? "messages" : "settings")}
          className="rounded p-1.5 opacity-80 transition-opacity hover:bg-[var(--sl-topbar-search-bg)] hover:opacity-100"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
