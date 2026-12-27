import { z } from "zod";
import type { CustomEmojiEntry } from "@/types";

export const MAX_CUSTOM_EMOJI_BYTES = 512 * 1024;
export const ACCEPTED_EMOJI_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;

const EMOJI_NAME_RE = /^[a-z0-9_-]{1,100}$/;

export function normalizeEmojiName(raw: string): string {
  return raw
    .trim()
    .replace(/^:+|:+$/g, "")
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_-]/g, "");
}

export function suggestEmojiNameFromFile(fileName: string): string {
  const stem = fileName.replace(/\.[^.]+$/, "");
  return normalizeEmojiName(stem).slice(0, 60);
}

export const emojiNameFieldSchema = z
  .string()
  .transform((v) => normalizeEmojiName(v))
  .refine((v) => EMOJI_NAME_RE.test(v), {
    message: "Use 1–100 lowercase letters, numbers, dashes, or underscores.",
  });

export const uploadEmojiSchema = z.object({
  name: emojiNameFieldSchema,
});

export const aliasEmojiSchema = z
  .object({
    name: emojiNameFieldSchema,
    aliasFor: emojiNameFieldSchema,
  })
  .refine((v) => v.name !== v.aliasFor, {
    message: "Alias name must differ from the target emoji.",
    path: ["aliasFor"],
  });

export type CustomEmojiFilterTab = "all" | "images" | "aliases";

export function filterCustomEmojiEntries(
  entries: CustomEmojiEntry[],
  query: string,
  tab: CustomEmojiFilterTab,
): CustomEmojiEntry[] {
  const q = normalizeEmojiName(query);
  return entries.filter((entry) => {
    if (tab === "images" && entry.aliasFor) return false;
    if (tab === "aliases" && !entry.aliasFor) return false;
    if (!q) return true;
    return (
      entry.name.includes(q) ||
      Boolean(entry.aliasFor && entry.aliasFor.toLowerCase().includes(q))
    );
  });
}
