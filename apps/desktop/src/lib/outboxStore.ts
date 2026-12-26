import { create } from "zustand";
import { tauriApi } from "@/services/tauri";
import type { CommandError, Message, OutboxItem } from "@/types";

export function isNetworkCommandError(err: CommandError | null | undefined): boolean {
  return err?.code === "network_error";
}

interface OutboxBackend {
  list: (workspaceId: string) => Promise<OutboxItem[]>;
  enqueue: (
    workspaceId: string,
    channelId: string,
    text: string,
    threadTs?: string | null,
    lastError?: string | null,
  ) => Promise<OutboxItem>;
  remove: (id: number) => Promise<void>;
  markError: (id: number, message: string) => Promise<void>;
}

const defaultBackend: OutboxBackend = {
  list: (wsId) => tauriApi.listOutbox(wsId),
  enqueue: (wsId, chId, text, threadTs, lastError) =>
    tauriApi.enqueueOutbox(wsId, chId, text, threadTs, lastError),
  remove: (id) => tauriApi.removeOutbox(id),
  markError: (id, msg) => tauriApi.markOutboxError(id, msg),
};

interface OutboxState {
  items: OutboxItem[];
  flushing: boolean;
  load: (workspaceId: string, backend?: OutboxBackend) => Promise<void>;
  enqueue: (
    input: {
      workspaceId: string;
      channelId: string;
      text: string;
      threadTs?: string | null;
      lastError?: string | null;
    },
    backend?: OutboxBackend,
  ) => Promise<OutboxItem>;
  remove: (id: number, backend?: OutboxBackend) => Promise<void>;
  flush: (
    workspaceId: string,
    sender: (item: OutboxItem) => Promise<Message>,
    onSent?: (created: Message, item: OutboxItem) => void,
    backend?: OutboxBackend,
  ) => Promise<number>;
  clearMemory: () => void;
}

export const useOutboxStore = create<OutboxState>((set, get) => ({
  items: [],
  flushing: false,

  load: async (workspaceId, backend = defaultBackend) => {
    try {
      const items = await backend.list(workspaceId);
      set({ items });
    } catch {
      // Keep current items if SQLite read fails
    }
  },

  enqueue: async (input, backend = defaultBackend) => {
    const created = await backend.enqueue(
      input.workspaceId,
      input.channelId,
      input.text,
      input.threadTs ?? null,
      input.lastError ?? null,
    );
    set((state) => ({ items: [...state.items, created] }));
    return created;
  },

  remove: async (id, backend = defaultBackend) => {
    set((state) => ({ items: state.items.filter((i) => i.id !== id) }));
    try {
      await backend.remove(id);
    } catch {
      // Non-fatal
    }
  },

  flush: async (workspaceId, sender, onSent, backend = defaultBackend) => {
    if (get().flushing) return 0;
    const pending = get().items.filter((i) => i.workspaceId === workspaceId);
    if (pending.length === 0) return 0;

    set({ flushing: true });
    let sentCount = 0;
    try {
      for (const item of pending) {
        try {
          const created = await sender(item);
          await get().remove(item.id, backend);
          sentCount += 1;
          onSent?.(created, item);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Network unavailable";
          set((state) => ({
            items: state.items.map((i) => (i.id === item.id ? { ...i, lastError: msg } : i)),
          }));
          try {
            await backend.markError(item.id, msg);
          } catch {
            // Non-fatal
          }
          break;
        }
      }
    } finally {
      set({ flushing: false });
    }
    return sentCount;
  },

  clearMemory: () => set({ items: [], flushing: false }),
}));
