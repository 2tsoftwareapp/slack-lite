import type { AppStoreGet, AppStoreSet, SidebarSlice } from "./types";

let navigatingHistory = false;

function navigateToTarget(get: AppStoreGet, target: string): void {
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
  set: AppStoreSet,
  get: AppStoreGet,
): Pick<SidebarSlice, "pushNavHistory" | "navBack" | "navForward"> {
  return {
    pushNavHistory: (entry) => {
      if (navigatingHistory) return;
      set((draft) => {
        if (draft.navHistory[draft.navIndex] === entry) return;
        const next = [...draft.navHistory.slice(0, draft.navIndex + 1), entry].slice(-40);
        draft.navHistory = next;
        draft.navIndex = next.length - 1;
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
