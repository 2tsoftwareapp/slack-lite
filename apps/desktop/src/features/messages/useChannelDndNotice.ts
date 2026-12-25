import { useEffect, useState } from "react";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { tauriApi } from "@/services/tauri";
import type { Conversation } from "@/types";

export function useChannelDndNotice(
  workspaceId: string | null,
  channel: Conversation | null,
): string | null {
  const [dndNotice, setDndNotice] = useState<string | null>(null);

  useEffect(() => {
    setDndNotice(null);
    if (!workspaceId || !channel || channel.conversationType !== "im" || !channel.dmUserId) {
      return;
    }
    let cancelled = false;
    void tauriApi
      .getUserDnd(workspaceId, channel.dmUserId)
      .then((info) => {
        if (cancelled) return;
        const now = Math.floor(Date.now() / 1000);
        const inDndWindow =
          info.snoozeEnabled ||
          (info.dndEnabled &&
            info.nextDndStartTs !== null &&
            info.nextDndEndTs !== null &&
            now >= info.nextDndStartTs &&
            now <= info.nextDndEndTs);
        if (inDndWindow) {
          setDndNotice(`${formatConversationName(channel)} has paused their notifications`);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [workspaceId, channel]);

  return dndNotice;
}
