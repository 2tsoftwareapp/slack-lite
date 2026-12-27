import { Activity, Bell, Files, Home, MessageSquare, Plus, Smile } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "@/stores/useAppStore";
import type { RailView } from "@/stores/slices/types";
import { cn, initialsFrom } from "@/components/ui";
import { StatusModal } from "@/features/profile/StatusModal";
import { formatProfileStatus } from "@/features/profile/userProfileUtils";
import { formatShortcut, KEYS } from "@/lib/keyboard";
import { queryKeys } from "@/lib/queryClient";
import { resolveSlackEmoji, useFullEmojiReady } from "@/lib/slackEmoji";
import { tauriApi } from "@/services/tauri";

const RAIL_TABS: { id: RailView; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "dms", label: "DMs", icon: MessageSquare },
  { id: "activity", label: "Activity", icon: Bell },
  { id: "files", label: "Files", icon: Files },
];

export function WorkspaceRail() {
  const {
    workspaces,
    activeWorkspaceId,
    activePanel,
    railView,
    conversations,
    sessionStatus,
    metrics,
    selectWorkspace,
    setActivePanel,
    setRailView,
    setNewDmOpen,
  } = useAppStore();

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  const [statusOpen, setStatusOpen] = useState(false);

  useEffect(() => {
    const onOpenStatus = () => setStatusOpen(true);
    window.addEventListener("slacklite:open-status-modal", onOpenStatus);
    return () => window.removeEventListener("slacklite:open-status-modal", onOpenStatus);
  }, []);
  const ownUserId = activeWorkspace?.userId ?? null;
  const ownProfile = useQuery({
    queryKey: queryKeys.userProfile(activeWorkspaceId ?? "", ownUserId ?? ""),
    queryFn: () => tauriApi.getUserProfile(activeWorkspaceId!, ownUserId!),
    enabled: Boolean(activeWorkspaceId && ownUserId),
    staleTime: 60_000,
    retry: false,
  });
  useFullEmojiReady(Boolean(ownProfile.data?.statusEmoji));
  const ownStatusEmoji = ownProfile.data?.statusEmoji
    ? (resolveSlackEmoji(ownProfile.data.statusEmoji) ?? null)
    : null;
  const ownStatusLabel = formatProfileStatus(ownProfile.data?.statusEmoji, ownProfile.data?.statusText);
  const totalMentions = conversations.reduce((acc, c) => acc + c.mentionCount, 0);
  const unreadDmCount = conversations.filter(
    (c) =>
      (c.conversationType === "im" || c.conversationType === "mpim") &&
      (c.hasUnreads || c.mentionCount > 0),
  ).length;

  const presenceColor =
    sessionStatus?.health === "valid"
      ? "var(--sl-presence-online)"
      : sessionStatus?.health === "expired"
        ? "var(--sl-presence-error)"
        : "var(--sl-presence-warn)";

  const rssMb = metrics?.rssMb ?? null;
  const underBudget = rssMb === null || rssMb < (metrics?.targetMb ?? 200);
  const monitorShortcut = formatShortcut({ key: KEYS.M, mod: true, shift: true });
  const monitorTitle =
    rssMb !== null
      ? `Resource monitor (${monitorShortcut}) · ${rssMb.toFixed(1)} MB · ${(metrics?.cpuPercent ?? 0).toFixed(1)}% CPU`
      : `Resource monitor (${monitorShortcut})`;

  return (
    <aside className="flex h-full w-[68px] shrink-0 flex-col items-center justify-between border-r border-[var(--sl-rail-border)] bg-[var(--sl-rail-bg)] py-3 select-none">
      {/* Top: Workspaces + Primary Slack Rail Tabs */}
      <div className="flex flex-col items-center gap-2.5">
        <div className="flex flex-col items-center gap-2.5">
          {workspaces.map((ws, index) => {
            const isSelected = ws.id === activeWorkspaceId && activePanel === "messages";
            const digit = index < 9 ? String(index + 1) : null;
            const shortcutHint = digit
              ? ` · ${formatShortcut({ key: digit, alt: true })} / ${formatShortcut({ key: digit, ctrl: true })} / ${formatShortcut({ key: digit, mod: true })}`
              : "";

            return (
              <div key={ws.id} className="relative flex items-center">
                {isSelected && (
                  <span className="absolute -left-3.5 h-5 w-1 rounded-r-full bg-[var(--sl-rail-active-ring)]" />
                )}
                <button
                  type="button"
                  title={`${ws.name}${ws.domain ? ` (${ws.domain}.slack.com)` : ""}${shortcutHint}`}
                  onClick={() => void selectWorkspace(ws.id)}
                  className={cn(
                    "relative flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold transition-all",
                    isSelected
                      ? "ring-2 ring-[var(--sl-rail-active-ring)] ring-offset-2 ring-offset-[var(--sl-rail-bg)]"
                      : "opacity-85 hover:opacity-100",
                  )}
                  style={{
                    backgroundColor: "var(--sl-rail-item-bg)",
                    color: "var(--sl-topbar-text)",
                  }}
                >
                  {ws.iconUrl ? (
                    <img
                      src={ws.iconUrl}
                      alt={ws.name}
                      className="h-full w-full rounded-lg object-cover"
                    />
                  ) : (
                    initialsFrom(ws.name)
                  )}
                  {digit && (
                    <span className="pointer-events-none absolute -right-1.5 -bottom-1.5 flex h-4 min-w-4 items-center justify-center rounded border border-[var(--sl-rail-border)] bg-[var(--sl-rail-bg)] px-0.5 font-mono text-[9px] font-medium text-[var(--sl-sidebar-text-muted)]">
                      {digit}
                    </span>
                  )}
                </button>
              </div>
            );
          })}

          <button
            type="button"
            title="Add or re-import workspace"
            onClick={() => setActivePanel("import")}
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-lg border border-dashed transition-colors",
              activePanel === "import"
                ? "border-[var(--sl-rail-active-ring)] bg-[var(--sl-rail-item-hover)] text-[var(--sl-topbar-text)]"
                : "border-[var(--sl-sidebar-text-muted)]/40 text-[var(--sl-sidebar-text-muted)] hover:border-[var(--sl-sidebar-text)] hover:text-[var(--sl-sidebar-text)]",
            )}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {activeWorkspace && (
          <>
            <div className="my-1 h-px w-8 bg-[var(--sl-rail-border)]" />
            <nav className="flex flex-col items-center gap-1.5">
              {RAIL_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activePanel === "messages" && railView === tab.id;
                const badge =
                  tab.id === "activity"
                    ? totalMentions
                    : tab.id === "dms"
                      ? unreadDmCount
                      : 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    title={tab.label}
                    onClick={() => setRailView(tab.id)}
                    className="group flex w-14 flex-col items-center gap-0.5 text-[10px] font-medium text-[var(--sl-sidebar-text-muted)] hover:text-[var(--sl-sidebar-text)]"
                  >
                    <span
                      className={cn(
                        "relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                        active
                          ? "bg-[var(--sl-rail-item-hover)] text-[var(--sl-topbar-text)]"
                          : "group-hover:bg-[var(--sl-rail-item-bg)]",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {badge > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--sl-presence-error)] px-1 font-mono text-[9px] font-bold text-white">
                          {badge > 99 ? "99+" : badge}
                        </span>
                      )}
                    </span>
                    <span className={active ? "text-[var(--sl-topbar-text)]" : undefined}>
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </nav>
          </>
        )}
      </div>

      {/* Bottom: Resource Monitor + Create New + User Profile Avatar */}
      <div className="flex flex-col items-center gap-2.5">
        <button
          type="button"
          title={monitorTitle}
          onClick={() => setActivePanel(activePanel === "monitor" ? "messages" : "monitor")}
          className={cn(
            "relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
            activePanel === "monitor"
              ? "bg-[var(--sl-rail-item-hover)] ring-2 ring-[var(--sl-rail-active-ring)]"
              : "bg-[var(--sl-rail-item-bg)] hover:bg-[var(--sl-rail-item-hover)]",
          )}
          style={{
            color: underBudget ? "var(--sl-presence-online)" : "var(--sl-presence-warn)",
          }}
        >
          <Activity className="h-4 w-4" />
        </button>

        {activeWorkspace && (
          <>
            <button
              type="button"
              title="New direct message"
              onClick={() => setNewDmOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--sl-rail-item-bg)] text-[var(--sl-topbar-text)] transition-colors hover:bg-[var(--sl-rail-item-hover)]"
            >
              <Plus className="h-4 w-4" />
            </button>

            <button
              type="button"
              data-rail-status-btn="true"
              title={ownStatusLabel ? `Status: ${ownStatusLabel}` : "Set a status"}
              onClick={() => setStatusOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--sl-rail-item-bg)] text-base text-[var(--sl-topbar-text)] transition-colors hover:bg-[var(--sl-rail-item-hover)]"
            >
              {ownStatusEmoji ?? <Smile className="h-4 w-4" />}
            </button>

            <button
              type="button"
              title={`${activeWorkspace.userName ? `@${activeWorkspace.userName}` : activeWorkspace.name} · ${sessionStatus?.health ?? "active"}`}
              onClick={() => setActivePanel(activePanel === "settings" ? "messages" : "settings")}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--sl-rail-item-bg)] text-xs font-bold text-[var(--sl-topbar-text)] hover:ring-2 hover:ring-[var(--sl-rail-active-ring)]"
            >
              {initialsFrom(activeWorkspace.userName || activeWorkspace.name)}
              <span
                className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[var(--sl-rail-bg)]"
                style={{ backgroundColor: presenceColor }}
              />
            </button>
          </>
        )}
      </div>
      {statusOpen && activeWorkspaceId && (
        <StatusModal workspaceId={activeWorkspaceId} userId={ownUserId} onClose={() => setStatusOpen(false)} />
      )}
    </aside>
  );
}
