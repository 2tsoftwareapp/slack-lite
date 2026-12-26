import { describe, expect, test } from "bun:test";
import type { Message, SavedLaterItem } from "@/types";
import { formatLaterDueDate, makeLaterKey, mergeLaterItems } from "./laterStore";

const mkMsg = (ts: string, text: string): Message => ({
  workspaceId: "W1",
  channelId: "C1",
  ts,
  userId: "U1",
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
  createdAt: 1700000100,
});

describe("laterStore", () => {
  test("merges remote Slack Later items with local saved messages and applies overrides", () => {
    const remote: SavedLaterItem[] = [
      {
        workspaceId: "W1",
        channelId: "C1",
        ts: "1700000100.000100",
        state: "in_progress",
        dateCreated: 1700000200,
        dateDue: null,
        dateCompleted: null,
        message: mkMsg("1700000100.000100", "Remote saved item"),
      },
    ];
    const local = [mkMsg("1700000150.000100", "Local saved item")];
    const overrides = {
      [makeLaterKey("C1", "1700000100.000100")]: {
        state: "completed" as const,
        dateCompleted: 1700000300,
      },
    };

    const merged = mergeLaterItems("W1", remote, local, overrides);
    expect(merged).toHaveLength(2);
    expect(merged[0].ts).toBe("1700000100.000100");
    expect(merged[0].state).toBe("completed");
    expect(merged[1].ts).toBe("1700000150.000100");
    expect(merged[1].state).toBe("in_progress");
  });

  test("formats overdue and upcoming due dates", () => {
    const now = 1700001000 * 1000;
    expect(formatLaterDueDate(1700000000, now).overdue).toBe(true);
    expect(formatLaterDueDate(1700000000, now).label).toContain("Overdue");
    expect(formatLaterDueDate(1700005000, now).overdue).toBe(false);
    expect(formatLaterDueDate(1700005000, now).label).toContain("Due");
  });
});
