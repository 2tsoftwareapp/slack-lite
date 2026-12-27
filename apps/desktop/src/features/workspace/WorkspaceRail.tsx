import { useQuery } from "@tanstack/react-query";
import { Activity, Plus, Smile } from "lucide-react";
import { useEffect, useState } from "react";
import { cn, initialsFrom } from "@/components/ui";
import { StatusModal } from "@/features/profile/StatusModal";
import { formatProfileStatus } from "@/features/profile/userProfileUtils";
import { formatShortcut, KEYS } from "@/lib/keyboard";
import { queryKeys } from "@/lib/queryClient";
import { resolveSlackEmoji, useFullEmojiReady } from "@/lib/slackEmoji";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

import { WorkspaceRailNavigation } from "./WorkspaceRailNavigation";

export function WorkspaceRail() {
  const {
    workspaces,
    activeWorkspaceId,
    activePanel,
    sessionStatus,
    metrics,
    setActivePanel,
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
  const ownStatusLabel = formatProfileStatus(
    ownProfile.data?.statusEmoji,
    ownProfile.data?.statusText,
  );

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
    <aside className="flex h-full w-[68px] shrink-0 flex-col items-center justify-between gap-2 border-r border-[var(--sl-rail-border)] bg-[var(--sl-rail-bg)] py-3 select-none">
      {/* Top: Workspaces + Primary Slack Rail Tabs */}
      <WorkspaceRailNavigation hasActiveWorkspace={Boolean(activeWorkspace)} />

      {/* Bottom: Resource Monitor + Create New + User Profile Avatar */}
      <div className="flex shrink-0 flex-col items-center gap-2.5">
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
        <StatusModal
          workspaceId={activeWorkspaceId}
          userId={ownUserId}
          onClose={() => setStatusOpen(false)}
        />
      )}
    </aside>
  );
}
