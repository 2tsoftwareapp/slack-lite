import { expect, spyOn, test } from "bun:test";
import { useOutboxStore } from "@/lib/outboxStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { OutboxItem } from "@/types";

const threadTs = "1700000000.000001";
const text = "A queued reply";

for (const queueSucceeds of [true, false]) {
  test(`a network failure preserves the optimistic reply until the queue write ${queueSucceeds ? "succeeds" : "fails"}`, async () => {
    const appState = useAppStore.getState();
    const outboxState = useOutboxStore.getState();
    const send = spyOn(tauriApi, "sendMessage").mockRejectedValue({
      code: "network_error",
      message: "Network unavailable",
    });
    let startWrite!: () => void;
    const writing = new Promise<void>((resolve) => {
      startWrite = resolve;
    });
    let commit!: (item: OutboxItem) => void;
    let rejectWrite!: (error: Error) => void;
    const write = new Promise<OutboxItem>((resolve, reject) => {
      commit = resolve;
      rejectWrite = reject;
    });
    const enqueue = spyOn(tauriApi, "enqueueOutbox").mockImplementation(() => {
      startWrite();
      return write;
    });
    const online = Object.getOwnPropertyDescriptor(navigator, "onLine");
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
    useAppStore.setState({
      activeWorkspaceId: "W1",
      activeChannelId: "C1",
      activeThreadTs: threadTs,
      messages: [],
      threadMessages: [],
    });
    useOutboxStore.getState().clearMemory();

    try {
      const result = useAppStore.getState().sendMessage(text, threadTs);
      await writing;
      expect(send).toHaveBeenCalledTimes(1);
      expect(enqueue).toHaveBeenCalledWith("W1", "C1", text, threadTs, "Network unavailable");
      expect(useAppStore.getState().threadMessages[0]?.optimisticStatus).toBe("sending");
      expect(useOutboxStore.getState().items).toEqual([]);

      if (queueSucceeds) {
        const item = {
          id: 1,
          workspaceId: "W1",
          channelId: "C1",
          threadTs,
          text,
          queuedAt: 1,
          lastError: "Network unavailable",
        };
        commit(item);
        expect(await result).toBe(true);
        expect(useAppStore.getState().threadMessages).toEqual([]);
        expect(useOutboxStore.getState().items).toEqual([item]);
      } else {
        rejectWrite(new Error("Queue storage unavailable"));
        expect(await result).toBe(false);
        expect(useAppStore.getState().threadMessages[0]?.optimisticStatus).toBe("failed");
        expect(useAppStore.getState().messageError?.message).toBe("Queue storage unavailable");
      }
    } finally {
      if (online) Object.defineProperty(navigator, "onLine", online);
      else Reflect.deleteProperty(navigator, "onLine");
      enqueue.mockRestore();
      send.mockRestore();
      useAppStore.setState(appState);
      useOutboxStore.setState(outboxState);
    }
  });
}
