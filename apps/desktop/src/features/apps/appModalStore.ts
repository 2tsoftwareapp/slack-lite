import { create } from "zustand";
import type { AppViewSurface } from "@/types";

interface AppModalState {
  workspaceId: string | null;
  modal: AppViewSurface | null;
  revision: number;
  openModal: (workspaceId: string, modal: AppViewSurface) => void;
  closeModal: () => void;
}

/** Global host state for Slack App Modals opened by Block Kit actions or App Home buttons. */
export const useAppModalStore = create<AppModalState>((set) => ({
  workspaceId: null,
  modal: null,
  revision: 0,
  openModal: (workspaceId, modal) => set((s) => ({ workspaceId, modal, revision: s.revision + 1 })),
  closeModal: () => set((s) => ({ workspaceId: null, modal: null, revision: s.revision + 1 })),
}));
