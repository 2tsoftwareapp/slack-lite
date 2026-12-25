import { Plus } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { cn, initialsFrom } from "@/components/ui";
import { formatShortcut } from "@/lib/keyboard";

export function WorkspaceRail() {
  const {
    workspaces,
    activeWorkspaceId,
    activePanel,
    selectWorkspace,
    setActivePanel,
  } = useAppStore();

  return (
    <aside className="flex h-full w-[68px] shrink-0 flex-col items-center justify-between border-r border-[var(--sl-rail-border)] bg-[var(--sl-rail-bg)] py-3">
      <div className="flex flex-col items-center gap-3">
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
    </aside>
  );
}
