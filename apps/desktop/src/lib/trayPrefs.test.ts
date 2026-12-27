import { describe, expect, test } from "bun:test";
import type { Conversation } from "@/types";
import { computeTrayUnreadSummary, formatWindowBadgeTitle } from "./trayPrefs";

const makeConv = (id: string, overrides: Partial<Conversation> = {}): Conversation => ({
  id,
  workspaceId: "W1",
  name: id,
  conversationType: "public_channel",
  topic: null,
  purpose: null,
  isArchived: false,
  isMember: true,
  numMembers: 5,
  dmUserId: null,
  avatarUrl: null,
  isBot: false,
  lastMessageTs: null,
  sortOrder: null,
  hasUnreads: false,
  mentionCount: 0,
  sectionName: null,
  ...overrides,
});

describe("trayPrefs", () => {
  test("computes unread mentions and unread dot while skipping muted and archived channels", () => {
    const convs = [
      makeConv("C1", { hasUnreads: true, mentionCount: 2 }),
      makeConv("C2", { hasUnreads: true, mentionCount: 0 }),
      makeConv("C_MUTED", { hasUnreads: true, mentionCount: 5 }),
      makeConv("C_ARCH", { isArchived: true, hasUnreads: true, mentionCount: 3 }),
    ];

    expect(computeTrayUnreadSummary(convs, new Set(["C_MUTED"]))).toEqual({
      unreadCount: 2,
      hasUnreads: true,
    });

    expect(computeTrayUnreadSummary([makeConv("C_CLEAN")], new Set())).toEqual({
      unreadCount: 0,
      hasUnreads: false,
    });
  });

  test("formats document window title badge with 99+ cap and toggle suppression", () => {
    expect(formatWindowBadgeTitle(3, true, true)).toBe("(3) Slack Lite");
    expect(formatWindowBadgeTitle(140, true, true)).toBe("(99+) Slack Lite");
    expect(formatWindowBadgeTitle(0, true, true)).toBe("• Slack Lite");
    expect(formatWindowBadgeTitle(5, true, false)).toBe("Slack Lite");
  });
});
