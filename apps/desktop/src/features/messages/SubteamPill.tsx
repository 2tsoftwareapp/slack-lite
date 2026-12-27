import { Loader2, Users } from "lucide-react";
import { useRef, useState } from "react";
import { initialsFrom } from "@/components/ui";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { useUserGroupsStore } from "@/lib/userGroupsStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { WorkspaceUser } from "@/types";

interface SubteamPillProps {
  id: string;
  label: string;
}

interface PopoverState {
  open: boolean;
  loading: boolean;
  members: WorkspaceUser[];
}

/** Interactive `@user-group` pill with a clickable member preview popover. */
export function SubteamPill({ id, label }: SubteamPillProps) {
  const workspaceId = useAppStore((s) => s.activeWorkspaceId);
  const groups = useUserGroupsStore((s) => (workspaceId ? s.byWorkspace[workspaceId] : undefined));
  const ensureLoaded = useUserGroupsStore((s) => s.ensureLoaded);

  const [pop, setPop] = useState<PopoverState>({ open: false, loading: false, members: [] });
  const containerRef = useRef<HTMLSpanElement>(null);

  useDismissibleLayer(pop.open, () => setPop((p) => ({ ...p, open: false })), containerRef);

  const group = groups?.find((g) => g.id === id);

  const handleToggle = async () => {
    const nextOpen = !pop.open;
    if (!nextOpen) {
      setPop((p) => ({ ...p, open: false }));
      return;
    }
    setPop({ open: true, loading: true, members: [] });
    if (!workspaceId) {
      setPop({ open: true, loading: false, members: [] });
      return;
    }
    try {
      const [allGroups, allUsers] = await Promise.all([
        ensureLoaded(workspaceId),
        tauriApi.listWorkspaceUsers(workspaceId),
      ]);
      const resolvedGroup = allGroups.find((g) => g.id === id);
      const idSet = new Set(resolvedGroup?.userIds ?? []);
      const members = allUsers.filter((u) => idSet.has(u.id));
      setPop({ open: true, loading: false, members });
    } catch {
      setPop({ open: true, loading: false, members: [] });
    }
  };

  return (
    <span ref={containerRef} className="relative inline-block">
      <button
        type="button"
        data-subteam-pill={id}
        onClick={() => void handleToggle()}
        className="inline-flex items-center gap-0.5 rounded bg-[var(--sl-link)]/15 px-1 py-0.5 font-medium text-[var(--sl-link)] hover:bg-[var(--sl-link)]/25"
      >
        <Users className="h-3 w-3 shrink-0 opacity-80" />
        <span>{label}</span>
      </button>

      {pop.open && (
        <div
          data-subteam-popover={id}
          className="absolute top-6 left-0 z-40 w-64 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] p-3 text-left text-xs shadow-xl"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="truncate font-bold text-[var(--sl-text-primary)]">
              {group?.name ?? label}
            </p>
            <span className="shrink-0 font-mono text-[10px] text-[var(--sl-text-muted)]">
              {group?.userCount ?? pop.members.length} members
            </span>
          </div>
          <p className="text-[11px] text-[var(--sl-link)]">{label}</p>
          {group?.description && (
            <p className="mt-1 text-[11px] text-[var(--sl-text-muted)]">{group.description}</p>
          )}

          <div className="mt-2 border-t border-[var(--sl-canvas-border)] pt-2">
            {pop.loading ? (
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--sl-text-muted)]">
                <Loader2 className="h-3 w-3 animate-spin" />
                Loading members...
              </div>
            ) : pop.members.length === 0 ? (
              <p className="text-[11px] text-[var(--sl-text-muted)]">No members listed.</p>
            ) : (
              <ul className="max-h-36 space-y-1 overflow-y-auto">
                {pop.members.map((u) => {
                  const name = u.displayName || u.realName || u.username || u.id;
                  return (
                    <li key={u.id} className="flex items-center gap-2 text-[11px]">
                      {u.avatarUrl ? (
                        <img
                          src={u.avatarUrl}
                          alt={name}
                          className="h-4 w-4 rounded object-cover"
                        />
                      ) : (
                        <span className="flex h-4 w-4 items-center justify-center rounded bg-[var(--sl-badge-bg)] text-[9px] font-bold">
                          {initialsFrom(name)}
                        </span>
                      )}
                      <span className="truncate text-[var(--sl-text-primary)]">{name}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </span>
  );
}
