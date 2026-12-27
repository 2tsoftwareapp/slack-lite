import {
  DEFAULT_QUICK_REACTIONS,
  loadQuickReactions,
  loadQuickReactionsEnabled,
  type QuickReactionSlotIndex,
  saveQuickReactions,
  saveQuickReactionsEnabled,
  updateQuickReactionSlot,
} from "@/lib/quickReactionsPrefs";
import { getSavedSkinTone, saveSkinTone } from "@/lib/slackEmoji";
import { tauriApi } from "@/services/tauri";
import {
  applyTheme,
  applyUiZoom,
  type ClockFormat,
  getOsPrefersDark,
  loadSavedClockFormat,
  loadSavedCustomSidebarTheme,
  loadSavedThemeId,
  loadSavedThemeSyncMode,
  loadSavedUiZoom,
  resolveThemeForOs,
  saveClockFormat,
  saveCustomSidebarTheme,
  saveThemeSyncMode,
  type ThemeId,
  type ThemeSyncMode,
  UI_ZOOM_DEFAULT,
} from "@/theme";
import type { AppSliceCreator, ComposerEnterBehavior, MessageDensity, ThemeSlice } from "./types";

const DENSITY_KEY = "slacklite:message-density";
const ENTER_BEHAVIOR_KEY = "slacklite:composer-enter-behavior";

function loadSavedDensity(): MessageDensity {
  if (typeof window === "undefined") return "cozy";
  return window.localStorage.getItem(DENSITY_KEY) === "compact" ? "compact" : "cozy";
}

function loadSavedEnterBehavior(): ComposerEnterBehavior {
  if (typeof window === "undefined") return "send";
  return window.localStorage.getItem(ENTER_BEHAVIOR_KEY) === "newline" ? "newline" : "send";
}

const initialSyncMode = loadSavedThemeSyncMode();
const initialThemeId = resolveThemeForOs(initialSyncMode, loadSavedThemeId(), getOsPrefersDark());

export const createThemeSlice: AppSliceCreator<ThemeSlice> = (set, get) => ({
  themeId: initialThemeId,
  themeSyncMode: initialSyncMode,
  customSidebarTheme: loadSavedCustomSidebarTheme(),
  uiZoom: loadSavedUiZoom(),
  clockFormat: loadSavedClockFormat(),
  messageDensity: loadSavedDensity(),
  composerEnterBehavior: loadSavedEnterBehavior(),
  quickReactions: loadQuickReactions(),
  quickReactionsEnabled: loadQuickReactionsEnabled(),
  defaultSkinTone: getSavedSkinTone(),
  customEmojisByWorkspace: {},

  setThemeId: (themeId: ThemeId) => {
    const applied = applyTheme(themeId, get().customSidebarTheme);
    set({ themeId: applied });
  },

  setThemeSyncMode: (themeSyncMode: ThemeSyncMode) => {
    saveThemeSyncMode(themeSyncMode);
    const nextTheme = resolveThemeForOs(themeSyncMode, get().themeId, getOsPrefersDark());
    const applied = applyTheme(nextTheme, get().customSidebarTheme);
    set({ themeSyncMode, themeId: applied });
  },

  syncThemeWithOs: (prefersDark: boolean) => {
    if (get().themeSyncMode !== "system") return;
    const nextTheme = resolveThemeForOs("system", get().themeId, prefersDark);
    const applied = applyTheme(nextTheme, get().customSidebarTheme);
    set({ themeId: applied });
  },

  setCustomSidebarTheme: (raw: string) => {
    const trimmed = raw.trim();
    saveCustomSidebarTheme(trimmed);
    applyTheme(get().themeId, trimmed);
    set({ customSidebarTheme: trimmed });
  },

  resetCustomSidebarTheme: () => {
    saveCustomSidebarTheme("");
    applyTheme(get().themeId, "");
    set({ customSidebarTheme: "" });
  },

  setUiZoom: (pct: number) => {
    const applied = applyUiZoom(pct);
    set({ uiZoom: applied });
  },

  stepUiZoom: (delta: number) => {
    const applied = applyUiZoom(get().uiZoom + delta);
    set({ uiZoom: applied });
  },

  resetUiZoom: () => {
    const applied = applyUiZoom(UI_ZOOM_DEFAULT);
    set({ uiZoom: applied });
  },

  setClockFormat: (clockFormat: ClockFormat) => {
    saveClockFormat(clockFormat);
    set({ clockFormat });
  },

  setMessageDensity: (messageDensity: MessageDensity) => {
    try {
      window.localStorage.setItem(DENSITY_KEY, messageDensity);
    } catch {
      // Ignore storage errors.
    }
    set({ messageDensity });
  },

  setComposerEnterBehavior: (composerEnterBehavior: ComposerEnterBehavior) => {
    try {
      window.localStorage.setItem(ENTER_BEHAVIOR_KEY, composerEnterBehavior);
    } catch {
      // Ignore storage errors.
    }
    set({ composerEnterBehavior });
  },

  setQuickReactionSlot: (index: QuickReactionSlotIndex, shortcode: string) => {
    const next = updateQuickReactionSlot(get().quickReactions, index, shortcode);
    if (next === get().quickReactions) return;
    saveQuickReactions(next);
    set({ quickReactions: next });
  },

  setQuickReactionsEnabled: (quickReactionsEnabled: boolean) => {
    saveQuickReactionsEnabled(quickReactionsEnabled);
    set({ quickReactionsEnabled });
  },

  resetQuickReactions: () => {
    const defaults: [string, string, string] = [...DEFAULT_QUICK_REACTIONS];
    saveQuickReactions(defaults);
    set({ quickReactions: defaults });
  },

  setDefaultSkinTone: (tone: number) => {
    const clamped = Math.max(0, Math.min(5, Math.floor(tone)));
    saveSkinTone(clamped);
    set({ defaultSkinTone: clamped });
  },

  loadCustomEmojis: async (workspaceId: string, force = false) => {
    if (!workspaceId || (!force && get().customEmojisByWorkspace[workspaceId])) return;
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
