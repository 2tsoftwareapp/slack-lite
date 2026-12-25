import { useRef, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Clock,
  HelpCircle,
  Loader2,
  Palette,
  Settings,
} from "lucide-react";
import { useActiveIpcCount } from "@/hooks/useAsyncAction";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { formatShortcut, KEYS } from "@/lib/keyboard";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { TopSearchBox } from "@/features/search/TopSearchBox";
import { useAppStore } from "@/stores/useAppStore";
import { THEME_PRESETS } from "@/theme";
import { ShortcutsHelpPopover } from "./ShortcutsHelpPopover";

export function TopNavBar() {
  const {
    activePanel,
    metrics,
    themeId,
    navHistory,
    navIndex,
    conversations,
    setThemeId,
    setActivePanel,
    navBack,
    navForward,
    selectChannel,
  } = useAppStore();

  const [historyOpen, setHistoryOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const historyRef = useRef<HTMLDivElement>(null);

  useDismissibleLayer(historyOpen, () => setHistoryOpen(false), historyRef);

  const activeIpcCount = useActiveIpcCount();
  const rssMb = metrics?.rssMb ?? null;
  const cpuPercent = metrics?.cpuPercent ?? null;
  const underBudget = rssMb === null || rssMb < (metrics?.targetMb ?? 200);
  const monitorShortcut = formatShortcut({ key: KEYS.M, mod: true, shift: true });

  const canGoBack = navIndex > 0;
  const canGoForward = navIndex >= 0 && navIndex < navHistory.length - 1;
  const recentChannels = [...new Set([...navHistory].reverse())]
    .slice(0, 8)
    .map((id) => conversations.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const cycleTheme = () => {
    const idx = THEME_PRESETS.findIndex((t) => t.id === themeId);
    const next = THEME_PRESETS[(idx + 1) % THEME_PRESETS.length];
    setThemeId(next.id);
  };

  return (
    <header className="relative flex h-10 shrink-0 items-center justify-between border-b border-[var(--sl-topbar-border)] bg-[var(--sl-topbar-bg)] px-3 text-[var(--sl-topbar-text)]">
      <div className="flex w-52 items-center gap-1.5">
        <span className="mr-1 text-xs font-semibold tracking-tight opacity-90">SlackLite</span>
        <button
          type="button"
          title="Back"
          disabled={!canGoBack}
          onClick={() => void navBack()}
          className="rounded p-1 opacity-80 transition-opacity hover:bg-[var(--sl-topbar-search-bg)] hover:opacity-100 disabled:opacity-30"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Forward"
          disabled={!canGoForward}
          onClick={() => void navForward()}
          className="rounded p-1 opacity-80 transition-opacity hover:bg-[var(--sl-topbar-search-bg)] hover:opacity-100 disabled:opacity-30"
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <div ref={historyRef} className="relative">
          <button
            type="button"
            title="Recent history"
            onClick={() => {
              setHistoryOpen((v) => !v);
              setHelpOpen(false);
            }}
            className="rounded p-1 opacity-80 transition-opacity hover:bg-[var(--sl-topbar-search-bg)] hover:opacity-100"
          >
            <Clock className="h-3.5 w-3.5" />
          </button>
          {historyOpen && (
            <div className="absolute top-8 left-0 z-50 w-56 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1.5 text-[var(--sl-text-primary)] shadow-xl">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
                Recent
              </p>
              {recentChannels.length === 0 ? (
                <p className="px-3 py-2 text-xs text-[var(--sl-text-muted)]">No history yet</p>
              ) : (
                recentChannels.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setHistoryOpen(false);
                      setActivePanel("messages");
                      void selectChannel(ch.id);
                    }}
                    className="flex w-full items-center truncate px-3 py-1.5 text-left text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
                  >
                    {ch.conversationType === "im" ? "" : "# "}
                    {formatConversationName(ch)}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
        {activeIpcCount > 0 && (
          <span
            title={`${activeIpcCount} background Rust request${activeIpcCount === 1 ? "" : "s"} in flight`}
            className="inline-flex items-center gap-1 rounded bg-[var(--sl-topbar-search-bg)] px-1.5 py-0.5 text-[10px] opacity-85"
          >
            <Loader2 className="h-2.5 w-2.5 animate-spin" />
          </span>
        )}
      </div>

      {/* Centered Slack-style inline quick-find box */}
      <TopSearchBox />

      {/* Right telemetry + quick theme + settings + help */}
      <div className="flex w-56 items-center justify-end gap-1">
        {rssMb !== null && (
          <button
            type="button"
            title={`App RAM: ${rssMb.toFixed(1)} MB · CPU: ${(cpuPercent ?? 0).toFixed(1)}% · Resource Monitor (${monitorShortcut})`}
            onClick={() => setActivePanel(activePanel === "monitor" ? "messages" : "monitor")}
            className="inline-flex items-center gap-1 rounded bg-[var(--sl-topbar-search-bg)] px-2 py-1 text-[11px] tabular-nums hover:bg-[var(--sl-topbar-search-hover)]"
            style={{
              color: underBudget ? "var(--sl-presence-online)" : "var(--sl-presence-warn)",
            }}
          >
            <Activity className="h-3 w-3" />
            <span>
              {Math.round(rssMb)} MB
              {cpuPercent !== null ? ` · ${cpuPercent.toFixed(1)}%` : ""}
            </span>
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

        <button
          type="button"
          title="Keyboard shortcuts"
          onClick={() => {
            setHelpOpen((v) => !v);
            setHistoryOpen(false);
          }}
          className="rounded p-1.5 opacity-80 transition-opacity hover:bg-[var(--sl-topbar-search-bg)] hover:opacity-100"
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>
      </div>

      {helpOpen && <ShortcutsHelpPopover onClose={() => setHelpOpen(false)} />}
    </header>
  );
}
