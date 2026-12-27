import { Loader2, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { initialsFrom } from "@/components/ui";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { normalizeText } from "@/lib/searchHits";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

export function NewDmModal() {
  const { newDmOpen, activeWorkspaceId, setNewDmOpen, openDmWithUser } = useAppStore();
  const [filter, setFilter] = useState("");

  const usersReq = useAsyncAction({
    key: "sidebar:list-users",
    mode: "latest",
    task: (wsId: string) => tauriApi.listWorkspaceUsers(wsId),
  });

  useKeyListener({
    key: KEYS.ESCAPE,
    allowInInput: true,
    enabled: newDmOpen,
    handler: () => setNewDmOpen(false),
  });

  useEffect(() => {
    if (newDmOpen && activeWorkspaceId) {
      setFilter("");
      void usersReq.run(activeWorkspaceId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newDmOpen, activeWorkspaceId]);

  if (!newDmOpen) return null;

  const q = normalizeText(filter.trim());
  const users = (usersReq.data ?? []).filter((u) => {
    if (u.isBot) return false;
    if (!q) return true;
    return normalizeText(`${u.displayName ?? ""} ${u.realName ?? ""} ${u.username ?? ""}`).includes(
      q,
    );
  });

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setNewDmOpen(false);
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="flex max-h-[75vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-4 py-3">
          <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">New direct message</h2>
          <button
            type="button"
            onClick={() => setNewDmOpen(false)}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[var(--sl-canvas-border)] p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
            <input
              type="text"
              autoFocus
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search people by name or @handle..."
              className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1.5 pr-3 pl-8 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {usersReq.loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[var(--sl-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading workspace members...
            </div>
          ) : users.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--sl-text-muted)]">
              No members matched.
            </p>
          ) : (
            users.slice(0, 80).map((user) => {
              const name = user.displayName || user.realName || user.username || user.id;
              return (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => void openDmWithUser(user.id)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-[var(--sl-canvas-hover)]"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={name}
                      className="h-7 w-7 shrink-0 rounded-md object-cover"
                    />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--sl-badge-bg)] text-[10px] font-bold text-[var(--sl-text-primary)]">
                      {initialsFrom(name)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[var(--sl-text-primary)]">
                      {name}
                    </p>
                    {user.username && (
                      <p className="truncate text-[11px] text-[var(--sl-text-muted)]">
                        @{user.username}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
