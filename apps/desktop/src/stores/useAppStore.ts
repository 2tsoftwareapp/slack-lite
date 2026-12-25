import { create } from "zustand";
import { createMessagingSlice } from "./slices/messagingSlice";
import { createSessionImportSlice } from "./slices/sessionImportSlice";
import { createWorkspaceSlice } from "./slices/workspaceSlice";
import type { AppStore } from "./slices/types";

export type { ActivePanel, AppStore } from "./slices/types";

export const useAppStore = create<AppStore>()((...args) => ({
  ...createSessionImportSlice(...args),
  ...createWorkspaceSlice(...args),
  ...createMessagingSlice(...args),
}));
