import { describe, expect, it } from "bun:test";
import type { Message, OutboxItem } from "@/types";
import { useOutboxStore } from "./outboxStore";

function createMemoryBackend() {
  let seq = 1;
  let rows: OutboxItem[] = [];
  return {
    list: async (wsId: string) => rows.filter((r) => r.workspaceId === wsId),
    enqueue: async (
      workspaceId: string,
      channelId: string,
      text: string,
      threadTs?: string | null,
      lastError?: string | null,
    ) => {
      const item: OutboxItem = {
        id: seq++,
        workspaceId,
        channelId,
        threadTs: threadTs ?? null,
        text,
        queuedAt: Date.now(),
        lastError: lastError ?? null,
      };
      rows.push(item);
      return item;
    },
    remove: async (id: number) => {
      rows = rows.filter((r) => r.id !== id);
    },
    markError: async (id: number, message: string) => {
      rows = rows.map((r) => (r.id === id ? { ...r, lastError: message } : r));
    },
  };
}

function fakeMessage(channelId: string, text: string, ts: string): Message {
  return {
    workspaceId: "T1",
    channelId,
    ts,
    userId: "U1",
    userName: "alice",
    avatarUrl: null,
    text,
    threadTs: null,
    replyCount: 0,
    editedTs: null,
    deleted: false,
    reactions: [],
    files: [],
    attachments: [],
    createdAt: Date.now(),
  };
}

describe("useOutboxStore (SQLite-backed)", () => {
  it("queues messages and flushes them in FIFO order on reconnect", async () => {
    const backend = createMemoryBackend();
    useOutboxStore.getState().clearMemory();
    await useOutboxStore
      .getState()
      .enqueue({ workspaceId: "T1", channelId: "C1", text: "first" }, backend);
    await useOutboxStore
      .getState()
      .enqueue({ workspaceId: "T1", channelId: "C1", text: "second" }, backend);
    expect(useOutboxStore.getState().items.length).toBe(2);

    const sent: string[] = [];
    const count = await useOutboxStore.getState().flush(
      "T1",
      async (item) => {
        sent.push(item.text);
        return fakeMessage(item.channelId, item.text, String(sent.length));
      },
      undefined,
      backend,
    );

    expect(count).toBe(2);
    expect(sent).toEqual(["first", "second"]);
    expect(useOutboxStore.getState().items.length).toBe(0);
  });

  it("stops flush and preserves remaining FIFO items on network failure", async () => {
    const backend = createMemoryBackend();
    useOutboxStore.getState().clearMemory();
    await useOutboxStore
      .getState()
      .enqueue({ workspaceId: "T1", channelId: "C1", text: "msg-1" }, backend);
    await useOutboxStore
      .getState()
      .enqueue({ workspaceId: "T1", channelId: "C1", text: "msg-2" }, backend);

    let calls = 0;
    const count = await useOutboxStore.getState().flush(
      "T1",
      async (item) => {
        calls += 1;
        if (calls === 1) throw new Error("offline");
        return fakeMessage(item.channelId, item.text, "2");
      },
      undefined,
      backend,
    );

    expect(count).toBe(0);
    expect(useOutboxStore.getState().items.map((i) => i.text)).toEqual(["msg-1", "msg-2"]);
    expect(useOutboxStore.getState().items[0].lastError).toBe("offline");
  });
});
