import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pin, Trash2 } from "lucide-react";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import { queryKeys } from "@/lib/queryClient";
import { normalizeCommandError, tauriApi } from "@/services/tauri";
import type { ChannelPin } from "@/types";
import { ChannelBookmarksTab } from "./ChannelBookmarksTab";
import { ChannelFilesTab } from "./ChannelFilesTab";
import type { ChannelSubTab } from "./ChannelSubTabs";
import { SlackMessageText } from "./SlackMessageText";

interface ChannelSubTabViewsProps {
  workspaceId: string;
  channelId: string;
  activeTab: Exclude<ChannelSubTab, "messages" | "app_home" | "canvas" | "lists">;
  onJumpToMessage: (ts: string) => void;
}

export function ChannelSubTabViews({
  workspaceId,
  channelId,
  activeTab,
  onJumpToMessage,
}: ChannelSubTabViewsProps) {
  const qc = useQueryClient();
  const pinsKey = queryKeys.channelPins(workspaceId, channelId);
  const bookmarksKey = queryKeys.bookmarks(workspaceId, channelId);
  const pins = useQuery({
    queryKey: pinsKey,
    queryFn: () => tauriApi.listPins(workspaceId, channelId),
    enabled: activeTab === "pins",
  });
  const bookmarks = useQuery({
    queryKey: bookmarksKey,
    queryFn: () => tauriApi.listBookmarks(workspaceId, channelId),
    enabled: activeTab === "bookmarks",
  });
  const files = useQuery({
    queryKey: queryKeys.channelFiles(workspaceId, channelId),
    queryFn: () => tauriApi.listChannelFiles(workspaceId, channelId),
    enabled: activeTab === "files",
  });
  const unpin = useMutation({
    mutationFn: (ts: string) => tauriApi.removePin(workspaceId, channelId, ts),
    onSuccess: async (_result, ts) => {
      await qc.cancelQueries({ queryKey: pinsKey });
      qc.setQueryData<ChannelPin[]>(pinsKey, (current) =>
        current?.filter((pin) => pin.message.ts !== ts),
      );
      await qc.invalidateQueries({ queryKey: pinsKey });
    },
  });

  const query = { pins, bookmarks, files }[activeTab];
  if (query.isPending) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading {activeTab}...
      </div>
    );
  }

  const error = query.error ?? (activeTab === "pins" ? unpin.error : null);
  return (
    <>
      {error && (
        <p role="alert" className="px-6 py-2 text-xs text-[var(--sl-danger-text)]">
          {normalizeCommandError(error).message}
        </p>
      )}
      {activeTab === "pins" && (
        <ChannelPins
          pins={pins.data ?? []}
          onJumpToMessage={onJumpToMessage}
          onUnpin={unpin.mutate}
          unpinning={unpin.isPending}
        />
      )}
      {activeTab === "bookmarks" && (
        <ChannelBookmarksTab
          workspaceId={workspaceId}
          channelId={channelId}
          bookmarks={bookmarks.data ?? []}
          onBookmarksChange={(update) => qc.setQueryData(bookmarksKey, update)}
        />
      )}
      {activeTab === "files" && (
        <ChannelFilesTab workspaceId={workspaceId} files={files.data ?? []} />
      )}
    </>
  );
}

function ChannelPins({
  pins,
  onJumpToMessage,
  onUnpin,
  unpinning,
}: {
  pins: ChannelPin[];
  onJumpToMessage: (ts: string) => void;
  onUnpin: (ts: string) => void;
  unpinning: boolean;
}) {
  return (
    <div className="flex-1 overflow-y-auto px-6 py-4">
      {pins.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-xs text-[var(--sl-text-muted)]">
          <Pin className="mb-2 h-6 w-6 opacity-60" />
          <p>No pinned messages in this conversation yet.</p>
        </div>
      ) : (
        <div className="mx-auto max-w-3xl space-y-3">
          {pins.map((pin) => (
            <div
              key={pin.message.ts}
              className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3.5"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sl-text-primary)]">
                    {pin.message.userName || pin.message.userId || "Unknown"}
                  </span>
                  <span className="text-[11px] text-[var(--sl-text-muted)]">
                    {formatSlackDate(pin.message.ts)} · {formatSlackTs(pin.message.ts)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onJumpToMessage(pin.message.ts)}
                    className="rounded px-2 py-0.5 text-[11px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
                  >
                    Jump
                  </button>
                  <button
                    type="button"
                    title="Unpin message"
                    disabled={unpinning}
                    onClick={() => onUnpin(pin.message.ts)}
                    className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <SlackMessageText text={pin.message.text} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
