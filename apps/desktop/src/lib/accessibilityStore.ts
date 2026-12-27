import { create } from "zustand";

const A11Y_STORAGE_KEY = "slacklite:a11y:prefs";

export interface AccessibilityPrefs {
  reduceMotion: boolean;
  pauseAnimatedGifs: boolean;
  highContrast: boolean;
  screenReaderAnnouncements: boolean;
}

export interface A11yAnnouncement {
  id: number;
  text: string;
  politeness: "polite" | "assertive";
}

function detectSystemReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function loadAccessibilityPrefs(): AccessibilityPrefs {
  const sysReduce = detectSystemReducedMotion();
  const fallback: AccessibilityPrefs = {
    reduceMotion: sysReduce,
    pauseAnimatedGifs: sysReduce,
    highContrast: false,
    screenReaderAnnouncements: true,
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPrefs>;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export function applyAccessibilityAttributes(prefs: AccessibilityPrefs): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.a11yReduceMotion = String(prefs.reduceMotion);
  root.dataset.a11yPauseGifs = String(prefs.pauseAnimatedGifs || prefs.reduceMotion);
  root.dataset.a11yHighContrast = String(prefs.highContrast);
}

interface AccessibilityState extends AccessibilityPrefs {
  announcement: A11yAnnouncement | null;
  updatePrefs: (patch: Partial<AccessibilityPrefs>) => void;
  announce: (text: string, politeness?: "polite" | "assertive") => void;
}

let announcementSeq = 0;

export const useAccessibilityStore = create<AccessibilityState>((set, get) => {
  const initial = loadAccessibilityPrefs();
  applyAccessibilityAttributes(initial);

  return {
    ...initial,
    announcement: null,

    updatePrefs: (patch) => {
      const prev = get();
      const next: AccessibilityPrefs = {
        reduceMotion: patch.reduceMotion ?? prev.reduceMotion,
        pauseAnimatedGifs: patch.pauseAnimatedGifs ?? prev.pauseAnimatedGifs,
        highContrast: patch.highContrast ?? prev.highContrast,
        screenReaderAnnouncements:
          patch.screenReaderAnnouncements ?? prev.screenReaderAnnouncements,
      };
      applyAccessibilityAttributes(next);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors.
        }
      }
      set(next);
    },

    announce: (text, politeness = "polite") => {
      const clean = text.trim();
      if (!clean || !get().screenReaderAnnouncements) return;
      announcementSeq += 1;
      set({ announcement: { id: announcementSeq, text: clean, politeness } });
    },
  };
});

/** Convenience helper to announce status changes to screen readers without subscribing. */
export function announceToScreenReader(
  text: string,
  politeness: "polite" | "assertive" = "polite",
): void {
  useAccessibilityStore.getState().announce(text, politeness);
}
