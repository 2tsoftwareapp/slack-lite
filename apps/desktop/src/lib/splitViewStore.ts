import { create } from "zustand";

interface SplitViewState {
  splitChannelId: string | null;
  openSplit: (channelId: string) => void;
  closeSplit: () => void;
}

/** Tracks the secondary side-by-side conversation open in Split View. */
export const useSplitViewStore = create<SplitViewState>((set) => ({
  splitChannelId: null,
  openSplit: (channelId) => set({ splitChannelId: channelId }),
  closeSplit: () => set({ splitChannelId: null }),
}));
