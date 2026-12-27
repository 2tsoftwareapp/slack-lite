import { create } from "zustand";

export interface ProfileAnchorRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type ActiveUserProfileOverlay =
  | {
      mode: "popover";
      workspaceId: string;
      userId: string;
      fallbackName?: string;
      fallbackAvatar?: string | null;
      anchor: ProfileAnchorRect;
    }
  | {
      mode: "drawer";
      workspaceId: string;
      userId: string;
      fallbackName?: string;
      fallbackAvatar?: string | null;
    }
  | null;

interface UserProfileStore {
  active: ActiveUserProfileOverlay;
  openPopover: (params: {
    workspaceId: string;
    userId: string;
    fallbackName?: string;
    fallbackAvatar?: string | null;
    anchor: ProfileAnchorRect;
  }) => void;
  openDrawer: (params: {
    workspaceId: string;
    userId: string;
    fallbackName?: string;
    fallbackAvatar?: string | null;
  }) => void;
  close: () => void;
}

export const useUserProfileStore = create<UserProfileStore>((set) => ({
  active: null,
  openPopover: (params) => set({ active: { mode: "popover", ...params } }),
  openDrawer: (params) => set({ active: { mode: "drawer", ...params } }),
  close: () => set({ active: null }),
}));

export function openProfileFromElement(
  workspaceId: string,
  userId: string | null | undefined,
  el: HTMLElement,
  fallbackName?: string,
  fallbackAvatar?: string | null,
) {
  if (!userId) return;
  const r = el.getBoundingClientRect();
  useUserProfileStore.getState().openPopover({
    workspaceId,
    userId,
    fallbackName,
    fallbackAvatar,
    anchor: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
  });
}
