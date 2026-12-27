import { describe, expect, test } from "bun:test";
import type { Message } from "@/types";
import {
  createOptimisticMessage,
  markOptimisticFailed,
  mergeWithPendingOptimistic,
  nextOptimisticTs,
  reconcileOptimisticSuccess,
  removeOptimisticMessage,
} from "./optimisticMessage";

const baseState = {
  workspaces: [{ id: "W1", userId: "U_ME", userName: "Alice" }],
  messages: [{ userId: "U_ME", userName: "Alice", avatarUrl: "https://example.com/a.png" }],
};

function makeServerMessage(ts: string, text: string): Message {
  return {
    workspaceId: "W1",
    channelId: "C1",
    ts,
    userId: "U_ME",
    userName: "Alice",
    avatarUrl: null,
    text,
    threadTs: null,
    replyCount: 0,
    editedTs: null,
    deleted: false,
    reactions: [],
    files: [],
    attachments: [],
    createdAt: 1700000000,
  };
}

describe("optimisticMessage", () => {
  test("nextOptimisticTs produces strictly increasing Slack-format timestamps", () => {
    const a = nextOptimisticTs();
    const b = nextOptimisticTs();
    expect(a).toMatch(/^\d+\.\d{6}$/);
    expect(b).toMatch(/^\d+\.\d{6}$/);
    expect(Number(b)).toBeGreaterThan(Number(a));
  });

  test("createOptimisticMessage populates sender profile and sending status", () => {
    const msg = createOptimisticMessage(baseState, "W1", "C1", "hello world");
    expect(msg.optimisticStatus).toBe("sending");
    expect(msg.userId).toBe("U_ME");
    expect(msg.userName).toBe("Alice");
    expect(msg.avatarUrl).toBe("https://example.com/a.png");
    expect(msg.text).toBe("hello world");
  });

  test("reconcileOptimisticSuccess swaps temp message and deduplicates RTM echoes", () => {
    const opt = createOptimisticMessage(baseState, "W1", "C1", "instant");
    const confirmed = makeServerMessage("1700000100.000100", "instant");

    const swapped = reconcileOptimisticSuccess([opt], opt.ts, confirmed);
    expect(swapped).toHaveLength(1);
    expect(swapped[0].ts).toBe("1700000100.000100");
    expect(swapped[0].optimisticStatus).toBeUndefined();

    // If RTM already appended confirmed before HTTP response returned:
    const deduped = reconcileOptimisticSuccess([opt, confirmed], opt.ts, confirmed);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].ts).toBe("1700000100.000100");
  });

  test("markOptimisticFailed, removeOptimisticMessage, and mergeWithPendingOptimistic", () => {
    const opt = createOptimisticMessage(baseState, "W1", "C1", "pending");
    const failed = markOptimisticFailed([opt], opt.ts);
    expect(failed[0].optimisticStatus).toBe("failed");

    const server = [makeServerMessage("1700000001.000000", "old")];
    const merged = mergeWithPendingOptimistic(server, failed);
    expect(merged).toHaveLength(2);
    expect(merged[1].ts).toBe(opt.ts);

    const removed = removeOptimisticMessage(merged, opt.ts);
    expect(removed).toHaveLength(1);
  });
});
