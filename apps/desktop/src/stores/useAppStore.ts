import { create } from "zustand";
import { createMessagingSlice } from "./slices/messagingSlice";
import { createSearchSlice } from "./slices/searchSlice";
import { createSessionImportSlice } from "./slices/sessionImportSlice";
import { createThemeSlice } from "./slices/themeSlice";
import { createThreadSearchSlice } from "./slices/threadSearchSlice";
import { createWorkspaceSlice } from "./slices/workspaceSlice";
import type { AppStore } from "./slices/types";

export type { ActivePanel, AppStore } from "./slices/types";

export const useAppStore = create<AppStore>()((...args) => ({
  ...createSessionImportSlice(...args),
  ...createWorkspaceSlice(...args),
  ...createMessagingSlice(...args),
  ...createThreadSearchSlice(...args),
  ...createSearchSlice(...args),
  ...createThemeSlice(...args),
}));
