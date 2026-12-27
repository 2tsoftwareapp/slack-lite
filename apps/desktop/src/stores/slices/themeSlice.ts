import {
  DEFAULT_QUICK_REACTIONS,
  loadQuickReactions,
  loadQuickReactionsEnabled,
  saveQuickReactions,
  saveQuickReactionsEnabled,
  updateQuickReactionSlot,
  type QuickReactionSlotIndex,
} from "@/lib/quickReactionsPrefs";
import { getSavedSkinTone, saveSkinTone } from "@/lib/slackEmoji";
import { tauriApi } from "@/services/tauri";
import { applyTheme, loadSavedThemeId, type ThemeId } from "@/theme";
import type {
  AppSliceCreator,
  ComposerEnterBehavior,
  MessageDensity,
  ThemeSlice,
} from "./types";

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

export const createThemeSlice: AppSliceCreator<ThemeSlice> = (set, get) => ({
  themeId: loadSavedThemeId(),
  messageDensity: loadSavedDensity(),
  composerEnterBehavior: loadSavedEnterBehavior(),
  quickReactions: loadQuickReactions(),
  quickReactionsEnabled: loadQuickReactionsEnabled(),
  defaultSkinTone: getSavedSkinTone(),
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
