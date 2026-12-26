import { create } from "zustand";

interface TypingEntry {
  userId: string;
  expiresAt: number;
}

interface RealtimeUiState {
  connected: boolean;
  typingByChannel: Record<string, TypingEntry[]>;
  presenceByUser: Record<string, string>;
  unreadMarkerByChannel: Record<string, string>;
  setConnected: (connected: boolean) => void;
  recordTyping: (channelId: string, userId: string) => void;
  pruneTyping: (now?: number) => void;
  setPresence: (userId: string, presence: string) => void;
  setPresenceMap: (entries: Record<string, string>) => void;
  setUnreadMarker: (channelId: string, ts: string | null) => void;
  reset: () => void;
}

const TYPING_TTL_MS = 4500;

export const useRealtimeStore = create<RealtimeUiState>((set) => ({
  connected: false,
  typingByChannel: {},
  presenceByUser: {},
  unreadMarkerByChannel: {},

  setConnected: (connected) => set({ connected }),

  recordTyping: (channelId, userId) =>
    set((state) => {
      const now = Date.now();
      const existing = (state.typingByChannel[channelId] ?? []).filter(
        (e) => e.expiresAt > now && e.userId !== userId,
      );
      return {
        typingByChannel: {
          ...state.typingByChannel,
          [channelId]: [...existing, { userId, expiresAt: now + TYPING_TTL_MS }],
        },
      };
    }),

  pruneTyping: (now = Date.now()) =>
    set((state) => {
      let changed = false;
      const next: Record<string, TypingEntry[]> = {};
      for (const [ch, list] of Object.entries(state.typingByChannel)) {
        const active = list.filter((e) => e.expiresAt > now);
        if (active.length !== list.length) changed = true;
        if (active.length > 0) next[ch] = active;
      }
      return changed ? { typingByChannel: next } : state;
    }),

  setPresence: (userId, presence) =>
    set((state) => ({
      presenceByUser: { ...state.presenceByUser, [userId]: presence },
    })),

  setPresenceMap: (entries) =>
    set((state) => ({
      presenceByUser: { ...state.presenceByUser, ...entries },
    })),

  setUnreadMarker: (channelId, ts) =>
    set((state) => {
      const next = { ...state.unreadMarkerByChannel };
      if (ts) next[channelId] = ts;
      else delete next[channelId];
      return { unreadMarkerByChannel: next };
    }),

  reset: () =>
    set({ connected: false, typingByChannel: {}, presenceByUser: {}, unreadMarkerByChannel: {} }),
}));
