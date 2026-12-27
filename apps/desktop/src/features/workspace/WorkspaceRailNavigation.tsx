import { Bell, Files, Home, MessageSquare, Plus } from "lucide-react";
import { cn, initialsFrom } from "@/components/ui";
import { formatShortcut } from "@/lib/keyboard";
import type { RailView } from "@/stores/slices/types";
import { useAppStore } from "@/stores/useAppStore";

const RAIL_TABS: { id: RailView; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "dms", label: "DMs", icon: MessageSquare },
  { id: "activity", label: "Activity", icon: Bell },
  { id: "files", label: "Files", icon: Files },
];

export function WorkspaceRailNavigation({ hasActiveWorkspace }: { hasActiveWorkspace: boolean }) {
  const {
    workspaces,
    activeWorkspaceId,
    activePanel,
    railView,
    conversations,
    selectWorkspace,
    setActivePanel,
    setRailView,
  } = useAppStore();

  const totalMentions = conversations.reduce((acc, c) => acc + c.mentionCount, 0);
  const unreadDmCount = conversations.filter(
    (c) =>
      (c.conversationType === "im" || c.conversationType === "mpim") &&
      (c.hasUnreads || c.mentionCount > 0),
  ).length;

  return (
    <div className="flex min-h-0 w-full flex-col items-center gap-2.5">
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-2.5 overflow-x-hidden overflow-y-auto py-1 [scrollbar-width:thin]">
        {workspaces.map((ws, index) => {
          const isSelected = ws.id === activeWorkspaceId && activePanel === "messages";
          const digit = index < 9 ? String(index + 1) : null;
          const shortcutHint = digit
            ? ` · ${formatShortcut({ key: digit, alt: true })} / ${formatShortcut({ key: digit, ctrl: true })} / ${formatShortcut({ key: digit, mod: true })}`
            : "";

          return (
            <div key={ws.id} className="relative flex shrink-0 items-center">
              {isSelected && (
                <span className="absolute -left-3 h-5 w-1 rounded-r-full bg-[var(--sl-rail-active-ring)]" />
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
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-dashed transition-colors",
            activePanel === "import"
              ? "border-[var(--sl-rail-active-ring)] bg-[var(--sl-rail-item-hover)] text-[var(--sl-topbar-text)]"
              : "border-[var(--sl-sidebar-text-muted)]/40 text-[var(--sl-sidebar-text-muted)] hover:border-[var(--sl-sidebar-text)] hover:text-[var(--sl-sidebar-text)]",
          )}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {hasActiveWorkspace && (
        <>
          <div className="my-1 h-px w-8 shrink-0 bg-[var(--sl-rail-border)]" />
          <nav className="flex shrink-0 flex-col items-center gap-1.5">
            {RAIL_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activePanel === "messages" && railView === tab.id;
              const badge =
                tab.id === "activity" ? totalMentions : tab.id === "dms" ? unreadDmCount : 0;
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
  );
}
