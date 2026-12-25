import { tauriApi } from "@/services/tauri";
import { applyTheme, loadSavedThemeId, type ThemeId } from "@/theme";
import type { AppSliceCreator, MessageDensity, ThemeSlice } from "./types";

const DENSITY_KEY = "slacklite:message-density";

function loadSavedDensity(): MessageDensity {
  if (typeof window === "undefined") return "cozy";
  return window.localStorage.getItem(DENSITY_KEY) === "compact" ? "compact" : "cozy";
}

export const createThemeSlice: AppSliceCreator<ThemeSlice> = (set, get) => ({
  themeId: loadSavedThemeId(),
  messageDensity: loadSavedDensity(),
  customEmojisByWorkspace: {},

  setThemeId: (themeId: ThemeId) => {
    const applied = applyTheme(themeId);
    set({ themeId: applied });
  },

  setMessageDensity: (messageDensity: MessageDensity) => {
    try {
      window.localStorage.setItem(DENSITY_KEY, messageDensity);
    } catch {
      // Ignore storage errors.
    }
    set({ messageDensity });
  },

  loadCustomEmojis: async (workspaceId: string) => {
    if (!workspaceId || get().customEmojisByWorkspace[workspaceId]) return;
    try {
      const emojis = await tauriApi.listCustomEmojis(workspaceId);
      set((state) => ({
        customEmojisByWorkspace: {
          ...state.customEmojisByWorkspace,
          [workspaceId]: emojis,
        },
      }));
    } catch {
      // Custom emoji loading is best-effort.
    }
  },
});
