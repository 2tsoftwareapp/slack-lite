import { BookUser, Hash, Loader2, Search, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { cn, initialsFrom } from "@/components/ui";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { normalizeText } from "@/lib/searchHits";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

export function DirectoriesView() {
  const { activeWorkspaceId, conversations, joinChannel, selectChannel, openDmWithUser } =
    useAppStore();
  const [tab, setTab] = useState<"people" | "channels">("people");
  const [filter, setFilter] = useState("");

  const usersReq = useAsyncAction({
    key: "directories:users",
    mode: "latest",
    task: (wsId: string) => tauriApi.listWorkspaceUsers(wsId),
  });

  const channelsReq = useAsyncAction({
    key: "directories:channels",
    mode: "latest",
    task: (wsId: string) => tauriApi.browseChannels(wsId),
  });

  useEffect(() => {
    if (!activeWorkspaceId) return;
    if (tab === "people") void usersReq.run(activeWorkspaceId);
    else void channelsReq.run(activeWorkspaceId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId, tab]);

  const q = normalizeText(filter.trim());
  const joinedIds = new Set(conversations.map((c) => c.id));
  const people = (usersReq.data ?? []).filter((u) => {
    if (u.isBot) return false;
    if (!q) return true;
    return normalizeText(`${u.displayName ?? ""} ${u.realName ?? ""} ${u.username ?? ""}`).includes(
      q,
    );
  });
  const channels = (channelsReq.data ?? []).filter(
    (c) => !q || normalizeText(`${c.name} ${c.purpose ?? ""}`).includes(q),
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[var(--sl-canvas-border)] px-6">
        <div className="flex items-center gap-3">
          <BookUser className="h-4 w-4 text-[var(--sl-link)]" />
          <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Directories</h1>
          <div className="flex items-center gap-1 rounded-lg bg-[var(--sl-canvas-surface)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab("people")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium",
                tab === "people"
                  ? "bg-[var(--sl-accent)] text-[var(--sl-accent-fg)]"
                  : "text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]",
              )}
            >
              <Users className="h-3.5 w-3.5" />
              People
            </button>
            <button
              type="button"
              onClick={() => setTab("channels")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium",
                tab === "channels"
                  ? "bg-[var(--sl-accent)] text-[var(--sl-accent-fg)]"
                  : "text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]",
              )}
            >
              <Hash className="h-3.5 w-3.5" />
              Channels
            </button>
          </div>
        </div>

        <div className="relative w-64">
          <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={tab === "people" ? "Search people..." : "Search channels..."}
            className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] py-1.5 pr-3 pl-8 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
          />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {tab === "people" ? (
          usersReq.loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading workspace directory...
            </div>
          ) : (
            <div className="mx-auto grid max-w-4xl grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {people.slice(0, 120).map((user) => {
                const name = user.displayName || user.realName || user.username || user.id;
                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => void openDmWithUser(user.id)}
                    className="flex items-center gap-3 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3 text-left hover:border-[var(--sl-link)]"
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={name}
                        className="h-10 w-10 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-xs font-bold text-[var(--sl-text-primary)]">
                        {initialsFrom(name)}
                      </span>
                    )}
                    <div className="min-w-0">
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
              })}
            </div>
          )
        ) : channelsReq.loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading workspace channels...
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-2">
            {channels.map((ch) => {
              const isJoined = joinedIds.has(ch.id) || ch.isMember;
              return (
                <div
                  key={ch.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 text-xs font-bold text-[var(--sl-text-primary)]">
                      <Hash className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
                      {ch.name}
                    </p>
                    {ch.purpose && (
                      <p className="mt-0.5 truncate text-[11px] text-[var(--sl-text-muted)]">
                        {ch.purpose}
                      </p>
                    )}
                  </div>
                  {isJoined ? (
                    <button
                      type="button"
                      onClick={() => void selectChannel(ch.id, false)}
                      className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1 text-xs text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
                    >
                      Open
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void joinChannel(ch.id)}
                      className="rounded-md bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
                    >
                      Join
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
