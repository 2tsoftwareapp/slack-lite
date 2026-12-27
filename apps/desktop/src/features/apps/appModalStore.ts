import { create } from "zustand";
import type { AppViewSurface } from "@/types";

interface AppModalState {
  workspaceId: string | null;
  modal: AppViewSurface | null;
  openModal: (workspaceId: string, modal: AppViewSurface) => void;
  closeModal: () => void;
}

/** Global host state for Slack App Modals opened by Block Kit actions or App Home buttons. */
export const useAppModalStore = create<AppModalState>((set) => ({
  workspaceId: null,
  modal: null,
  openModal: (workspaceId, modal) => set({ workspaceId, modal }),
  closeModal: () => set({ workspaceId: null, modal: null }),
}));
