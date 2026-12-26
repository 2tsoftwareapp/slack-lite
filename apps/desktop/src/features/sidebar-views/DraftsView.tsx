import { Activity, useCallback, useEffect, useMemo, useState } from "react";
import { PencilLine, Trash2 } from "lucide-react";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Message, ScheduledMessageItem } from "@/types";
import { ScheduledMessagesTab } from "./ScheduledMessagesTab";
import { SentMessagesTab } from "./SentMessagesTab";

type DraftsTab = "drafts" | "scheduled" | "sent";

export function DraftsView() {
  const { activeWorkspaceId, workspaces, drafts, conversations, selectChannel, openSearchHit, saveDraft } =
    useAppStore();
  const [tab, setTab] = useState<DraftsTab>("drafts");
  const [scheduled, setScheduled] = useState<{ items: ScheduledMessageItem[]; loading: boolean }>({
    items: [],
    loading: false,
  });
  const [sent, setSent] = useState<{ items: Message[]; loading: boolean }>({
    items: [],
    loading: false,
  });

  const ownUserId = workspaces.find((w) => w.id === activeWorkspaceId)?.userId ?? null;
  const channelsById = useMemo(
    () => new Map(conversations.map((c) => [c.id, c])),
    [conversations],
  );
  const draftEntries = Object.entries(drafts).filter(([, text]) => text.trim().length > 0);

  const loadScheduled = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setScheduled((s) => ({ ...s, loading: true }));
    try {
      const items = await tauriApi.listScheduledMessages(activeWorkspaceId);
      setScheduled({ items, loading: false });
    } catch {
      setScheduled((s) => ({ ...s, loading: false }));
    }
  }, [activeWorkspaceId]);

  const loadSent = useCallback(async () => {
    if (!activeWorkspaceId || !ownUserId) return;
    setSent((s) => ({ ...s, loading: true }));
    try {
      const items = await tauriApi.listSentMessages(activeWorkspaceId, ownUserId, 100);
      setSent({ items, loading: false });
    } catch {
      setSent((s) => ({ ...s, loading: false }));
    }
  }, [activeWorkspaceId, ownUserId]);

  useEffect(() => {
    void loadScheduled();
    void loadSent();
  }, [loadScheduled, loadSent]);

  const tabs: { id: DraftsTab; label: string; count: number }[] = [
    { id: "drafts", label: "Drafts", count: draftEntries.length },
    { id: "scheduled", label: "Scheduled", count: scheduled.items.length },
    { id: "sent", label: "Sent", count: sent.items.length },
  ];

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="shrink-0 border-b border-[var(--sl-canvas-border)] px-6 pt-3">
        <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Drafts &amp; sent</h1>
        <div className="mt-2 flex gap-4" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              data-drafts-tab={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 border-b-2 pb-2 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? "border-[var(--sl-link)] text-[var(--sl-text-primary)]"
                  : "border-transparent text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              <span>{t.label}</span>
              <span className="rounded-full bg-[var(--sl-badge-bg)] px-1.5 py-0.2 font-mono text-[10px]">
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        <Activity mode={tab === "drafts" ? "visible" : "hidden"}>
          {draftEntries.length === 0 ? (
            <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
              No saved drafts. Start typing a message in any channel and it will be saved locally.
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-2.5">
              {draftEntries.map(([channelId, text]) => {
                const conv = channelsById.get(channelId);
                return (
                  <div
                    key={channelId}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4 hover:border-[var(--sl-link)]"
                  >
                    <button
                      type="button"
                      onClick={() => void selectChannel(channelId, false)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--sl-text-primary)]">
                        <PencilLine className="h-3.5 w-3.5 text-[var(--sl-link)]" />
                        {conv ? formatConversationName(conv) : channelId}
                      </p>
                      <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs text-[var(--sl-text-secondary)]">
                        {text}
                      </p>
                    </button>
                    <button
                      type="button"
                      title="Discard draft"
                      onClick={() => void saveDraft(channelId, "")}
                      className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </Activity>

        <Activity mode={tab === "scheduled" ? "visible" : "hidden"}>
          {activeWorkspaceId && (
            <ScheduledMessagesTab
              workspaceId={activeWorkspaceId}
              items={scheduled.items}
              loading={scheduled.loading}
              channelsById={channelsById}
              onRefresh={() => void loadScheduled()}
              onItemsChange={(items) => setScheduled((s) => ({ ...s, items }))}
            />
          )}
        </Activity>

        <Activity mode={tab === "sent" ? "visible" : "hidden"}>
          <SentMessagesTab
            items={sent.items}
            loading={sent.loading}
            channelsById={channelsById}
            onRefresh={() => void loadSent()}
            onJump={(channelId, ts) => void openSearchHit(channelId, ts)}
          />
        </Activity>
      </div>
    </main>
  );
}
