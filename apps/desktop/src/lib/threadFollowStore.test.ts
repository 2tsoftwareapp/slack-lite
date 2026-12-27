import { describe, expect, test } from "bun:test";
import { shouldDeliverChannelNotification } from "./notificationPrefs";
import { resolveThreadFollowed, useThreadFollowStore } from "./threadFollowStore";

describe("threadFollowStore", () => {
  test("resolves explicit overrides and falls back to default participation state", () => {
    expect(resolveThreadFollowed(null, true)).toBe(true);
    expect(resolveThreadFollowed(null, false)).toBe(false);
    expect(resolveThreadFollowed("following", false)).toBe(true);
    expect(resolveThreadFollowed("unfollowed", true)).toBe(false);
  });

  test("toggles follow state and wires into thread notification delivery", () => {
    const store = useThreadFollowStore.getState();
    const followed = store.toggleFollow("W1", "C1", "1700.1", false);
    expect(followed).toBe(true);
    expect(useThreadFollowStore.getState().getOverride("W1", "C1", "1700.1")).toBe("following");

    // Following a thread notifies even in a mentions-only channel
    expect(
      shouldDeliverChannelNotification({
        globalMode: "mentions_and_dms",
        override: "mentions",
        isMuted: false,
        isDm: false,
        mentionsSelf: false,
        threadFollow: "following",
      }),
    ).toBe(true);

    // Unfollowing suppresses replies in that thread even in an all-messages channel
    const unfollowed = useThreadFollowStore.getState().toggleFollow("W1", "C1", "1700.1", false);
    expect(unfollowed).toBe(false);
    expect(
      shouldDeliverChannelNotification({
        globalMode: "all",
        override: "all",
        isMuted: false,
        isDm: false,
        mentionsSelf: false,
        threadFollow: "unfollowed",
      }),
    ).toBe(false);
  });
});
