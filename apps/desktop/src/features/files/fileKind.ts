import type { MessageFile } from "@/types";

export type PreviewFileKind =
  | "image"
  | "pdf"
  | "word"
  | "spreadsheet"
  | "pptx"
  | "markdown"
  | "html"
  | "audio"
  | "video"
  | "text"
  | "other";

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif"]);
const WORD_EXTS = new Set(["docx", "doc", "odt", "rtf"]);
const SPREADSHEET_EXTS = new Set(["xlsx", "xls", "xlsm", "xlsb", "ods", "csv", "tsv"]);
const PPTX_EXTS = new Set(["pptx", "ppt", "odp"]);
const MARKDOWN_EXTS = new Set(["md", "markdown", "mdx"]);
const HTML_EXTS = new Set(["html", "htm", "xhtml"]);
const AUDIO_EXTS = new Set(["mp3", "wav", "ogg", "m4a", "aac", "flac", "opus"]);
const VIDEO_EXTS = new Set(["mp4", "webm", "mov", "m4v", "ogv"]);
const TEXT_EXTS = new Set([
  "txt",
  "log",
  "json",
  "jsonl",
  "yaml",
  "yml",
  "toml",
  "xml",
  "css",
  "scss",
  "js",
  "mjs",
  "cjs",
  "jsx",
  "ts",
  "tsx",
  "rs",
  "py",
  "go",
  "java",
  "kt",
  "swift",
  "c",
  "h",
  "cpp",
  "hpp",
  "cs",
  "rb",
  "php",
  "sh",
  "bash",
  "zsh",
  "sql",
  "env",
  "ini",
  "conf",
  "cfg",
  "diff",
  "patch",
  "dockerfile",
  "makefile",
  "gitignore",
  "properties",
]);

export function getFileExtension(file: Pick<MessageFile, "name" | "filetype">): string {
  const fromName = file.name.includes(".") ? (file.name.split(".").pop()?.toLowerCase() ?? "") : "";
  if (fromName) return fromName;
  return (file.filetype ?? "").toLowerCase();
}

export function classifyFileKind(
  file: Pick<MessageFile, "name" | "mimetype" | "filetype">,
): PreviewFileKind {
  const mime = (file.mimetype ?? "").toLowerCase();
  const ext = getFileExtension(file);
  const ft = (file.filetype ?? "").toLowerCase();

  if (mime.startsWith("image/") || IMAGE_EXTS.has(ext) || IMAGE_EXTS.has(ft)) return "image";
  if (mime === "application/pdf" || ext === "pdf" || ft === "pdf") return "pdf";
  if (
    WORD_EXTS.has(ext) ||
    WORD_EXTS.has(ft) ||
    mime.includes("wordprocessingml") ||
    mime === "application/msword"
  ) {
    return "word";
  }
  if (
    SPREADSHEET_EXTS.has(ext) ||
    SPREADSHEET_EXTS.has(ft) ||
    mime.includes("spreadsheet") ||
    mime.includes("excel") ||
    mime === "text/csv" ||
    mime === "text/tab-separated-values"
  ) {
    return "spreadsheet";
  }
  if (
    PPTX_EXTS.has(ext) ||
    PPTX_EXTS.has(ft) ||
    mime.includes("presentationml") ||
    mime.includes("powerpoint")
  ) {
    return "pptx";
  }
  if (MARKDOWN_EXTS.has(ext) || MARKDOWN_EXTS.has(ft) || mime === "text/markdown") {
    return "markdown";
  }
  if (
    HTML_EXTS.has(ext) ||
    HTML_EXTS.has(ft) ||
    mime === "text/html" ||
    mime === "application/xhtml+xml"
  ) {
    return "html";
  }
  if (mime.startsWith("audio/") || AUDIO_EXTS.has(ext) || AUDIO_EXTS.has(ft)) return "audio";
  if (mime.startsWith("video/") || VIDEO_EXTS.has(ext) || VIDEO_EXTS.has(ft)) return "video";
  if (
    mime.startsWith("text/") ||
    mime === "application/json" ||
    mime === "application/xml" ||
    mime === "application/javascript" ||
    TEXT_EXTS.has(ext) ||
    TEXT_EXTS.has(ft)
  ) {
    return "text";
  }
  return "other";
}

export function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function decodeBytesToText(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

export function resolvePreviewMime(
  file: Pick<MessageFile, "name" | "mimetype" | "filetype">,
  serverContentType: string | null,
): string {
  if (file.mimetype) return file.mimetype;
  if (serverContentType && !serverContentType.includes("octet-stream")) {
    return serverContentType.split(";")[0].trim();
  }
  const ext = getFileExtension(file);
  const map: Record<string, string> = {
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    m4a: "audio/mp4",
    mp4: "video/mp4",
    webm: "video/webm",
    mov: "video/quicktime",
  };
  return map[ext] ?? "application/octet-stream";
}
