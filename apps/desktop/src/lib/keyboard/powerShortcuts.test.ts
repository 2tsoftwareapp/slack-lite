import { describe, expect, it } from "bun:test";
import type { Conversation, Message } from "@/types";
import { findLastEditableMessageTs, findNextUnreadChannelId } from "./powerShortcuts";

const makeConv = (id: string, hasUnreads: boolean, isArchived = false): Conversation =>
  ({
    id,
    workspaceId: "W1",
    name: id,
    conversationType: "public_channel",
    isArchived,
    hasUnreads,
    mentionCount: hasUnreads ? 1 : 0,
  }) as Conversation;

const makeMsg = (ts: string, userId: string, text: string): Message =>
  ({
    ts,
    channelId: "C1",
    userId,
    text,
  }) as Message;

describe("powerShortcuts", () => {
  it("cycles unread channels forward and backward with wrap-around", () => {
    const convs = [
      makeConv("C1", true),
      makeConv("C2", false),
      makeConv("C3", true),
      makeConv("C4", true, true),
    ];
    expect(findNextUnreadChannelId(convs, "C2", "next")).toBe("C1");
    expect(findNextUnreadChannelId(convs, "C1", "next")).toBe("C3");
    expect(findNextUnreadChannelId(convs, "C3", "next")).toBe("C1");
    expect(findNextUnreadChannelId(convs, "C1", "prev")).toBe("C3");
    expect(findNextUnreadChannelId([makeConv("C2", false)], "C2", "next")).toBeNull();
  });

  it("finds the last editable message authored by the current user", () => {
    const msgs = [
      makeMsg("1.0", "U_ME", "first"),
      makeMsg("2.0", "U_OTHER", "hi"),
      makeMsg("3.0", "U_ME", "latest"),
    ];
    expect(findLastEditableMessageTs(msgs, "U_ME")).toBe("3.0");
    expect(findLastEditableMessageTs(msgs, "U_NONE")).toBeNull();
  });
});
