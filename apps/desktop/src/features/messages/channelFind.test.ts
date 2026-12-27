import { describe, expect, test } from "bun:test";
import type { Message } from "@/types";
import { findChannelMatches, stepMatchIndex } from "./channelFind";

const makeMsg = (ts: string, text: string, extra: Partial<Message> = {}): Message => ({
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
  createdAt: Number(ts),
  ...extra,
});

describe("channelFind", () => {
  test("matches accent-insensitively across message text and file names, skipping deleted", () => {
    const msgs = [
      makeMsg("100", "Café release checklist"),
      makeMsg("200", "Deleted cafe note", { deleted: true }),
      makeMsg("300", "Attached spec", {
        files: [
          {
            id: "F1",
            name: "cafe-architecture.pdf",
            title: "Cafe Architecture",
            mimetype: "application/pdf",
            filetype: "pdf",
            size: 10,
            urlPrivate: null,
            thumbUrl: null,
          },
        ],
      }),
    ];

    expect(findChannelMatches(msgs, "cafe")).toEqual(["100", "300"]);
    expect(findChannelMatches(msgs, "cafe release")).toEqual(["100"]);
    expect(findChannelMatches(msgs, "   ")).toEqual([]);
  });

  test("wraps match index cleanly on next and previous", () => {
    expect(stepMatchIndex(0, 3, -1)).toBe(2);
    expect(stepMatchIndex(2, 3, 1)).toBe(0);
    expect(stepMatchIndex(1, 3, 1)).toBe(2);
    expect(stepMatchIndex(0, 0, 1)).toBe(-1);
  });
});
