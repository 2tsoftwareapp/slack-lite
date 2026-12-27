import { expect, test } from "bun:test";
import type { OutboxItem } from "@/types";
import { filterOutboxItems } from "./filterOutboxItems";

const root: OutboxItem = {
  id: 1,
  workspaceId: "W1",
  channelId: "C1",
  threadTs: null,
  text: "Queued message",
  queuedAt: 1,
  lastError: null,
};

test("channel and thread bars only show queued items for their own destination", () => {
  const reply = { ...root, id: 2, threadTs: "10.000001" };
  const items = [
    root,
    reply,
    { ...reply, id: 3, threadTs: "10.000002" },
    { ...reply, id: 4, channelId: "C2" },
    { ...reply, id: 5, workspaceId: "W2" },
    { ...root, id: 6, channelId: "C2" },
  ];
  expect(filterOutboxItems(items, "W1", "C1")).toEqual([root]);
  expect(filterOutboxItems(items, "W1", "C1", reply.threadTs)).toEqual([reply]);
  expect(filterOutboxItems(items, "W1", "C1", "10.000003")).toEqual([]);
});
