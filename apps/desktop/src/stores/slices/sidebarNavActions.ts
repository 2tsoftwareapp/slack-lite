import type { AppStore, SidebarSlice } from "./types";

type StoreSet = (
  partial: Partial<AppStore> | ((state: AppStore) => Partial<AppStore>),
) => void;
type StoreGet = () => AppStore;

let navigatingHistory = false;

function navigateToTarget(get: StoreGet, target: string): void {
  navigatingHistory = true;
  try {
    if (target.startsWith("panel:")) {
      get().setActivePanel(target.slice(6) as "messages" | "import" | "settings" | "monitor");
    } else if (target.startsWith("rail:")) {
      get().setRailView(target.slice(5) as "home" | "dms" | "activity" | "files");
    } else if (target.startsWith("sub:")) {
      get().setHomeSubView(
        target.slice(4) as "channel" | "unreads" | "threads" | "drafts" | "saved" | "directories",
      );
    } else {
      void get().selectChannel(target, false);
    }
  } finally {
    navigatingHistory = false;
  }
}

/** Unified Back / Forward navigation history actions for channels, sidebar views, and panels. */
export function createSidebarNavActions(
  set: StoreSet,
  get: StoreGet,
): Pick<SidebarSlice, "pushNavHistory" | "navBack" | "navForward"> {
  return {
    pushNavHistory: (entry) => {
      if (navigatingHistory) return;
      set((state) => {
        if (state.navHistory[state.navIndex] === entry) return state;
        const next = [...state.navHistory.slice(0, state.navIndex + 1), entry].slice(-40);
        return { navHistory: next, navIndex: next.length - 1 };
      });
    },

    navBack: async () => {
      const { navHistory, navIndex } = get();
      if (navIndex <= 0) return;
      const target = navHistory[navIndex - 1];
      if (!target) return;
      set({ navIndex: navIndex - 1 });
      navigateToTarget(get, target);
    },

    navForward: async () => {
      const { navHistory, navIndex } = get();
      if (navIndex < 0 || navIndex >= navHistory.length - 1) return;
      const target = navHistory[navIndex + 1];
      if (!target) return;
      set({ navIndex: navIndex + 1 });
      navigateToTarget(get, target);
    },
  };
}
