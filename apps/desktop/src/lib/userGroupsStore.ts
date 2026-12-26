import { create } from "zustand";
import { tauriApi } from "@/services/tauri";
import type { UserGroup } from "@/types";

interface UserGroupsState {
  byWorkspace: Record<string, UserGroup[]>;
  loadedWorkspaces: Record<string, boolean>;
  ensureLoaded: (workspaceId: string) => Promise<UserGroup[]>;
}

/** Caches Slack User Groups (`@subteam`) per workspace for autocomplete and preview popovers. */
export const useUserGroupsStore = create<UserGroupsState>((set, get) => ({
  byWorkspace: {},
  loadedWorkspaces: {},

  ensureLoaded: async (workspaceId) => {
    const state = get();
    if (state.loadedWorkspaces[workspaceId]) {
      return state.byWorkspace[workspaceId] ?? [];
    }
    set((s) => ({ loadedWorkspaces: { ...s.loadedWorkspaces, [workspaceId]: true } }));
    try {
      const groups = await tauriApi.listUserGroups(workspaceId);
      set((s) => ({ byWorkspace: { ...s.byWorkspace, [workspaceId]: groups } }));
      return groups;
    } catch {
      return [];
    }
  },
}));
