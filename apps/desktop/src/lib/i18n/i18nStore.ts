import { create } from "zustand";
import { translate, type LocaleId, type TranslationKey } from "./translations";

const LOCALE_STORAGE_KEY = "slacklite:i18n:locale";

export function detectInitialLocale(): LocaleId {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === "en" || saved === "vi" || saved === "ja") return saved;
    } catch {
      // Ignore storage errors.
    }
    const nav = (window.navigator?.language ?? "en").toLowerCase();
    if (nav.startsWith("vi")) return "vi";
    if (nav.startsWith("ja")) return "ja";
  }
  return "en";
}

function applyHtmlLang(locale: LocaleId): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
}

interface I18nState {
  locale: LocaleId;
  setLocale: (locale: LocaleId) => void;
}

export const useI18nStore = create<I18nState>((set) => {
  const initial = detectInitialLocale();
  applyHtmlLang(initial);
  return {
    locale: initial,
    setLocale: (locale) => {
      applyHtmlLang(locale);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
        } catch {
          // Ignore storage errors.
        }
      }
      set({ locale });
    },
  };
});

export function useI18n() {
  const locale = useI18nStore((s) => s.locale);
  const setLocale = useI18nStore((s) => s.setLocale);
  const t = (key: TranslationKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);
  return { locale, setLocale, t };
}
