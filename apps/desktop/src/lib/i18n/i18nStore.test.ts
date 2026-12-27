import { describe, expect, it } from "bun:test";
import { translate } from "./translations";
import { useI18nStore } from "./i18nStore";

describe("i18n", () => {
  it("translates keys accurately across English, Vietnamese, and Japanese", () => {
    expect(translate("en", "sidebar.unreads")).toBe("Unreads");
    expect(translate("vi", "sidebar.unreads")).toBe("Chưa đọc");
    expect(translate("ja", "sidebar.unreads")).toBe("未読");
    expect(translate("vi", "tabs.messages")).toBe("Tin nhắn");
    expect(translate("ja", "tabs.bookmarks")).toBe("ブックマーク");
  });

  it("updates active locale in store cleanly", () => {
    const store = useI18nStore.getState();
    store.setLocale("vi");
    expect(useI18nStore.getState().locale).toBe("vi");
    store.setLocale("ja");
    expect(useI18nStore.getState().locale).toBe("ja");
    store.setLocale("en");
  });
});
