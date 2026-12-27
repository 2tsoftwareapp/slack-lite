import { Hash, Loader2, Plus, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { normalizeText } from "@/lib/searchHits";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { CreateChannelModal } from "./CreateChannelModal";

export function BrowseChannelsModal() {
  const {
    browseChannelsOpen,
    activeWorkspaceId,
    conversations,
    setBrowseChannelsOpen,
    joinChannel,
    selectChannel,
  } = useAppStore();

  const [filter, setFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const browseReq = useAsyncAction({
    key: "sidebar:browse-channels",
    mode: "latest",
    task: (wsId: string) => tauriApi.browseChannels(wsId),
  });

  useKeyListener({
    key: KEYS.ESCAPE,
    allowInInput: true,
    enabled: browseChannelsOpen,
    handler: () => setBrowseChannelsOpen(false),
  });

  useEffect(() => {
    if (browseChannelsOpen && activeWorkspaceId) {
      setFilter("");
      void browseReq.run(activeWorkspaceId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [browseChannelsOpen, activeWorkspaceId]);

  if (!browseChannelsOpen) return null;

  const joinedIds = new Set(conversations.map((c) => c.id));
  const q = normalizeText(filter.trim());
  const list = (browseReq.data ?? []).filter(
    (c) => !q || normalizeText(`${c.name} ${c.purpose ?? ""}`).includes(q),
  );

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setBrowseChannelsOpen(false);
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="flex max-h-[75vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-4 py-3">
          <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Browse channels</h2>
          <div className="flex items-center gap-2">
            {activeWorkspaceId && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1 rounded-md bg-[var(--sl-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Create channel
              </button>
            )}
            <button
              type="button"
              onClick={() => setBrowseChannelsOpen(false)}
              className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {createOpen && activeWorkspaceId && (
          <CreateChannelModal
            workspaceId={activeWorkspaceId}
            onClose={() => {
              setCreateOpen(false);
              setBrowseChannelsOpen(false);
            }}
          />
        )}

        <div className="border-b border-[var(--sl-canvas-border)] p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
            <input
              type="text"
              autoFocus
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search public channels to join..."
              className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1.5 pr-3 pl-8 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {browseReq.loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[var(--sl-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading workspace channels...
            </div>
          ) : list.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--sl-text-muted)]">
              No channels matched.
            </p>
          ) : (
            list.map((ch) => {
              const isJoined = joinedIds.has(ch.id) || ch.isMember;
              return (
                <div
                  key={ch.id}
                  className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-[var(--sl-canvas-hover)]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-xs font-bold text-[var(--sl-text-primary)]">
                      <Hash className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
                      {ch.name}
                    </p>
                    {ch.purpose && (
                      <p className="truncate text-[11px] text-[var(--sl-text-muted)]">
                        {ch.purpose}
                      </p>
                    )}
                  </div>
                  {isJoined ? (
                    <button
                      type="button"
                      onClick={() => {
                        setBrowseChannelsOpen(false);
                        void selectChannel(ch.id, false);
                      }}
                      className="rounded-md border border-[var(--sl-canvas-border)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
                    >
                      Open
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void joinChannel(ch.id)}
                      className="rounded-md bg-[var(--sl-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
                    >
                      Join
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
