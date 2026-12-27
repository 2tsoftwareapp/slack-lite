import { describe, expect, it } from "bun:test";
import { useAccessibilityStore } from "./accessibilityStore";

describe("accessibilityStore", () => {
  it("toggles reduceMotion, pauseAnimatedGifs, and highContrast preferences", () => {
    const store = useAccessibilityStore.getState();
    store.updatePrefs({ reduceMotion: true, pauseAnimatedGifs: true, highContrast: true });
    const next = useAccessibilityStore.getState();
    expect(next.reduceMotion).toBe(true);
    expect(next.pauseAnimatedGifs).toBe(true);
    expect(next.highContrast).toBe(true);
    store.updatePrefs({ reduceMotion: false, pauseAnimatedGifs: false, highContrast: false });
  });

  it("emits screen-reader announcements only when enabled", () => {
    const store = useAccessibilityStore.getState();
    store.updatePrefs({ screenReaderAnnouncements: true });
    store.announce("Switched to #alpha-dev", "polite");
    expect(useAccessibilityStore.getState().announcement?.text).toBe("Switched to #alpha-dev");

    store.updatePrefs({ screenReaderAnnouncements: false });
    store.announce("Should be ignored", "assertive");
    expect(useAccessibilityStore.getState().announcement?.text).toBe("Switched to #alpha-dev");
    store.updatePrefs({ screenReaderAnnouncements: true });
  });
});
