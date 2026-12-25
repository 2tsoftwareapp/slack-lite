import { applyTheme, loadSavedThemeId, type ThemeId } from "@/theme";
import type { AppSliceCreator, ThemeSlice } from "./types";

export const createThemeSlice: AppSliceCreator<ThemeSlice> = (set) => ({
  themeId: loadSavedThemeId(),

  setThemeId: (themeId: ThemeId) => {
    const applied = applyTheme(themeId);
    set({ themeId: applied });
  },
});
