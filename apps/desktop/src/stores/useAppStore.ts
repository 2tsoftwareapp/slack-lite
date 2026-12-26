import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { createMessagingSlice } from "./slices/messagingSlice";
import { createMonitorSlice } from "./slices/monitorSlice";
import { createSearchSlice } from "./slices/searchSlice";
import { createSessionImportSlice } from "./slices/sessionImportSlice";
import { createSidebarSlice } from "./slices/sidebarSlice";
import { createThemeSlice } from "./slices/themeSlice";
import { createThreadSearchSlice } from "./slices/threadSearchSlice";
import { createWorkspaceSlice } from "./slices/workspaceSlice";
import type { AppStore } from "./slices/types";

export type { ActivePanel, AppStore } from "./slices/types";

export const useAppStore = create<AppStore>()(
  immer((set, get, store) => ({
    ...createSessionImportSlice(set, get, store),
    ...createWorkspaceSlice(set, get, store),
    ...createMessagingSlice(set, get, store),
    ...createThreadSearchSlice(set, get, store),
    ...createSearchSlice(set, get, store),
    ...createSidebarSlice(set, get, store),
    ...createThemeSlice(set, get, store),
    ...createMonitorSlice(set, get, store),
  })),
);
