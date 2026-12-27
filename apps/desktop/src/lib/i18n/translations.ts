export type LocaleId = "en" | "vi" | "ja";

export interface LocaleMeta {
  id: LocaleId;
  nativeLabel: string;
  englishLabel: string;
}

export const SUPPORTED_LOCALES: readonly LocaleMeta[] = [
  { id: "en", nativeLabel: "English", englishLabel: "English" },
  { id: "vi", nativeLabel: "Tiếng Việt", englishLabel: "Vietnamese" },
  { id: "ja", nativeLabel: "日本語", englishLabel: "Japanese" },
] as const;

const EN = {
  "sidebar.unreads": "Unreads",
  "sidebar.threads": "Threads",
  "sidebar.drafts": "Drafts & sent",
  "sidebar.saved": "Saved",
  "sidebar.directories": "Directories",
  "tabs.home": "Home",
  "tabs.messages": "Messages",
  "tabs.files": "Files & links",
  "tabs.pins": "Pins",
  "tabs.bookmarks": "Bookmarks",
  "tabs.lists": "Lists",
  "tabs.canvas": "Canvas",
  "settings.title": "Preferences",
  "settings.language.title": "Language & Region",
  "settings.language.desc": "Choose your preferred interface language for SlackLite.",
  "settings.density.title": "Message display",
  "settings.density.desc": "Choose Cozy (avatars) or Compact (inline timestamps & dense feed)",
  "settings.a11y.title": "Accessibility",
  "settings.a11y.desc": "Motion, visual contrast, GIF playback, and screen-reader preferences.",
  "common.save": "Save",
  "common.cancel": "Cancel",
  "common.refresh": "Refresh",
} as const;

export type TranslationKey = keyof typeof EN;

const VI: Record<TranslationKey, string> = {
  "sidebar.unreads": "Chưa đọc",
  "sidebar.threads": "Chuỗi tin nhắn",
  "sidebar.drafts": "Nháp & đã gửi",
  "sidebar.saved": "Đã lưu",
  "sidebar.directories": "Danh bạ",
  "tabs.home": "Trang chủ",
  "tabs.messages": "Tin nhắn",
  "tabs.files": "Tệp & liên kết",
  "tabs.pins": "Đã ghim",
  "tabs.bookmarks": "Dấu trang",
  "tabs.lists": "Danh sách",
  "tabs.canvas": "Canvas",
  "settings.title": "Cài đặt",
  "settings.language.title": "Ngôn ngữ & Khu vực",
  "settings.language.desc": "Chọn ngôn ngữ hiển thị giao diện cho SlackLite.",
  "settings.density.title": "Hiển thị tin nhắn",
  "settings.density.desc": "Chọn chế độ Rộng rãi (có ảnh đại diện) hoặc Gọn nhẹ",
  "settings.a11y.title": "Trợ năng",
  "settings.a11y.desc": "Giảm chuyển động, độ tương phản cao, tạm dừng GIF và trình đọc màn hình.",
  "common.save": "Lưu",
  "common.cancel": "Huỷ",
  "common.refresh": "Làm mới",
};

const JA: Record<TranslationKey, string> = {
  "sidebar.unreads": "未読",
  "sidebar.threads": "スレッド",
  "sidebar.drafts": "下書き・送信済み",
  "sidebar.saved": "保存済み",
  "sidebar.directories": "ディレクトリ",
  "tabs.home": "ホーム",
  "tabs.messages": "メッセージ",
  "tabs.files": "ファイルとリンク",
  "tabs.pins": "ピン留め",
  "tabs.bookmarks": "ブックマーク",
  "tabs.lists": "リスト",
  "tabs.canvas": "Canvas",
  "settings.title": "環境設定",
  "settings.language.title": "言語と地域",
  "settings.language.desc": "SlackLite の表示言語を選択します。",
  "settings.density.title": "メッセージ表示",
  "settings.density.desc": "ゆったり表示（アバター付き）またはコンパクト表示を選択",
  "settings.a11y.title": "アクセシビリティ",
  "settings.a11y.desc": "視覚効果の軽減、ハイコントラスト、GIF 一時停止、スクリーンリーダー設定。",
  "common.save": "保存",
  "common.cancel": "キャンセル",
  "common.refresh": "更新",
};

export const TRANSLATIONS: Record<LocaleId, Record<TranslationKey, string>> = {
  en: EN,
  vi: VI,
  ja: JA,
};

export function translate(
  locale: LocaleId,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const dict = TRANSLATIONS[locale] ?? TRANSLATIONS.en;
  let text = dict[key] ?? TRANSLATIONS.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}
