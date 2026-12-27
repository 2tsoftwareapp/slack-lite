import { useEffect, useMemo, useState } from "react";
import type { SuggestTrigger } from "@/lib/composerSuggest";
import { useFullEmojiReady } from "@/lib/slackEmoji";
import { useUserGroupsStore } from "@/lib/userGroupsStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { UserGroup, WorkspaceUser } from "@/types";
import { buildSuggestItems, type SuggestItem } from "./ComposerSuggestPopover";

const EMPTY_GROUPS: UserGroup[] = [];

export function useComposerSuggestions(
  workspaceId: string | null,
  rawTrigger: SuggestTrigger | null,
) {
  const [users, setUsers] = useState<WorkspaceUser[]>([]);
  const [dismissed, setDismissed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const conversations = useAppStore((s) => s.conversations);
  const userGroups = useUserGroupsStore((s) =>
    workspaceId ? (s.byWorkspace[workspaceId] ?? EMPTY_GROUPS) : EMPTY_GROUPS,
  );
  const ensureUserGroups = useUserGroupsStore((s) => s.ensureLoaded);
  const customEmojis = useAppStore((s) =>
    workspaceId ? (s.customEmojisByWorkspace[workspaceId] ?? null) : null,
  );

  useEffect(() => {
    if (!workspaceId) {
      setUsers([]);
      return;
    }
    let cancelled = false;
    void ensureUserGroups(workspaceId);
    void tauriApi
      .listWorkspaceUsers(workspaceId)
      .then((list) => {
        if (!cancelled) setUsers(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [workspaceId, ensureUserGroups]);

  useEffect(() => {
    setDismissed(false);
    setActiveIndex(0);
  }, [rawTrigger?.kind, rawTrigger?.query, rawTrigger?.start]);

  const trigger = dismissed ? null : rawTrigger;
  const emojiReady = useFullEmojiReady(trigger?.kind === "emoji");

  const items = useMemo<SuggestItem[]>(
    () =>
      trigger ? buildSuggestItems(trigger, users, conversations, customEmojis, userGroups) : [],
    [conversations, customEmojis, emojiReady, trigger, userGroups, users],
  );

  return {
    trigger,
    items,
    customEmojis,
    activeIndex: items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0,
    setActiveIndex,
    dismiss: () => setDismissed(true),
    moveUp: () => setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0)),
    moveDown: () => setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0)),
  };
}
