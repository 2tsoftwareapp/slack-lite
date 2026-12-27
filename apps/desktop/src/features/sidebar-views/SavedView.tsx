import { useMutation, useQuery } from "@tanstack/react-query";
import { Bookmark, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { mergeLaterItems, useLaterStore } from "@/lib/laterStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { SavedLaterItem, SavedLaterState } from "@/types";
import { LaterItemCard } from "./LaterItemCard";
import { RemindersTab } from "./RemindersTab";

type LaterTabId = SavedLaterState | "reminders";

const TABS: ReadonlyArray<{ id: LaterTabId; label: string }> = [
  { id: "in_progress", label: "In Progress" },
  { id: "archived", label: "Archived" },
  { id: "completed", label: "Completed" },
  { id: "reminders", label: "Reminders" },
];

export function SavedView() {
  const [activeTab, setActiveTab] = useState<LaterTabId>("in_progress");
  const { activeWorkspaceId, savedByWorkspace, conversations, openSearchHit, toggleSaveMessage } =
    useAppStore();
  const overridesByWorkspace = useLaterStore((s) => s.overridesByWorkspace);
  const getWorkspaceOverrides = useLaterStore((s) => s.getWorkspaceOverrides);
  const patchItem = useLaterStore((s) => s.patchItem);

  const localSaved = activeWorkspaceId ? (savedByWorkspace[activeWorkspaceId] ?? []) : [];
  const channelsById = useMemo(() => new Map(conversations.map((c) => [c.id, c])), [conversations]);

  const laterQuery = useQuery({
    queryKey: ["later", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: () => tauriApi.listSavedLater(activeWorkspaceId!),
    staleTime: 60_000,
    retry: false,
  });

  const syncLaterMutation = useMutation({
    mutationFn: (vars: {
      channelId: string;
      ts: string;
      action: "save" | "complete" | "reopen" | "archive" | "delete";
      dateDue?: number | null;
    }) =>
      tauriApi.updateSavedLater(
        activeWorkspaceId!,
        vars.channelId,
        vars.ts,
        vars.action,
        vars.dateDue,
      ),
  });

  const overrides = useMemo(
    () =>
      activeWorkspaceId
        ? (overridesByWorkspace[activeWorkspaceId] ?? getWorkspaceOverrides(activeWorkspaceId))
        : {},
    [activeWorkspaceId, overridesByWorkspace, getWorkspaceOverrides],
  );

  const allItems = useMemo(
    () =>
      activeWorkspaceId
        ? mergeLaterItems(activeWorkspaceId, laterQuery.data ?? [], localSaved, overrides)
        : [],
    [activeWorkspaceId, laterQuery.data, localSaved, overrides],
  );

  const counts: Record<SavedLaterState, number> = {
    in_progress: allItems.filter((i) => i.state === "in_progress").length,
    archived: allItems.filter((i) => i.state === "archived").length,
    completed: allItems.filter((i) => i.state === "completed").length,
  };
  const visible = allItems.filter((i) => i.state === activeTab);

  const handleSetState = (item: SavedLaterItem, nextState: SavedLaterState) => {
    if (!activeWorkspaceId) return;
    patchItem(activeWorkspaceId, item.channelId, item.ts, {
      state: nextState,
      dateCompleted: nextState === "completed" ? Math.floor(Date.now() / 1000) : null,
    });
    const action =
      nextState === "completed" ? "complete" : nextState === "archived" ? "archive" : "reopen";
    syncLaterMutation.mutate({
      channelId: item.channelId,
      ts: item.ts,
      action,
      dateDue: item.dateDue,
    });
  };

  const handleSetDueDate = (item: SavedLaterItem, dateDue: number | null) => {
    if (!activeWorkspaceId) return;
    patchItem(activeWorkspaceId, item.channelId, item.ts, { dateDue });
    syncLaterMutation.mutate({ channelId: item.channelId, ts: item.ts, action: "save", dateDue });
  };

  const handleRemove = (item: SavedLaterItem) => {
    if (!activeWorkspaceId) return;
    patchItem(activeWorkspaceId, item.channelId, item.ts, { deleted: true });
    if (item.message) {
      const existsLocally = localSaved.some(
        (m) => m.channelId === item.channelId && m.ts === item.ts,
      );
      if (existsLocally) toggleSaveMessage(item.message);
    }
    syncLaterMutation.mutate({ channelId: item.channelId, ts: item.ts, action: "delete" });
  };

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] px-6">
        <div className="flex items-center gap-2">
          <Bookmark className="h-4 w-4 text-[var(--sl-link)]" />
          <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Later</h1>
          <span className="rounded-full bg-[var(--sl-badge-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--sl-text-secondary)]">
            {allItems.length}
          </span>
        </div>
        <button
          type="button"
          title="Sync Later items from Slack"
          onClick={() => void laterQuery.refetch()}
          className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${laterQuery.isFetching ? "animate-spin" : ""}`} />
        </button>
      </header>

      <div className="flex items-center gap-1 border-b border-[var(--sl-canvas-border)] px-6 pt-2">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-later-tab={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 pb-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-[var(--sl-link)] text-[var(--sl-text-primary)]"
                  : "border-transparent text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.id !== "reminders" && (
                <span className="rounded-full bg-[var(--sl-badge-bg)] px-1.5 py-0.2 font-mono text-[10px]">
                  {counts[tab.id]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {activeTab === "reminders" && activeWorkspaceId ? (
          <RemindersTab workspaceId={activeWorkspaceId} />
        ) : (
          <>
            {laterQuery.isError && (
              <div className="mx-auto mb-3 max-w-3xl rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-2 text-xs text-[var(--sl-text-muted)]">
                Showing locally saved items (Slack Later sync unavailable).
              </div>
            )}
            {visible.length === 0 ? (
              <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
                {activeTab === "in_progress"
                  ? "No items in progress. Hover any message and click Bookmark to save it for Later."
                  : activeTab === "archived"
                    ? "No archived Later items."
                    : "No completed Later items yet."}
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-3">
                {visible.map((item) => (
                  <LaterItemCard
                    key={`${item.channelId}:${item.ts}`}
                    item={item}
                    conversation={channelsById.get(item.channelId)}
                    onSetState={(nextState) => handleSetState(item, nextState)}
                    onSetDueDate={(dateDue) => handleSetDueDate(item, dateDue)}
                    onRemove={() => handleRemove(item)}
                    onJump={() =>
                      void openSearchHit(item.channelId, item.ts, item.message?.threadTs)
                    }
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
