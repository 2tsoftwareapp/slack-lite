import { z } from "zod";

export function normalizeChannelSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export function normalizeBookmarkUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return trimmed.includes("://") ? trimmed : `https://${trimmed}`;
}

function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const beforeSlash = trimmed.split("/")[0] ?? "";
  const colonIdx = beforeSlash.indexOf(":");
  if (colonIdx !== -1) {
    const after = beforeSlash.slice(colonIdx + 1);
    if (after && !after.startsWith("//") && !/^\d+$/.test(after)) {
      return false;
    }
  }
  const normalized = normalizeBookmarkUrl(trimmed);
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const createChannelSchema = z.object({
  name: z
    .string()
    .refine(
      (v) => normalizeChannelSlug(v).length > 0,
      "Enter a channel name with letters or numbers",
    ),
  description: z.string().max(250, "Description must be 250 characters or fewer"),
  isPrivate: z.boolean(),
});

export const renameChannelSchema = z.object({
  name: z.string().refine((v) => normalizeChannelSlug(v).length > 0, "Enter a valid channel name"),
});

export const bookmarkSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120, "Title is too long"),
  link: z.string().refine(isSafeHttpUrl, "Enter a valid http:// or https:// URL"),
  emoji: z.string().max(64, "Emoji shortcode is too long"),
});

export const snippetSchema = z.object({
  title: z.string().max(120, "Title is too long"),
  ext: z.string().min(1),
  content: z.string().refine((v) => v.trim().length > 0, "Snippet content is required"),
  comment: z.string().max(500, "Comment is too long"),
});

export const sectionNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Section name is required")
    .max(80, "Name must be ≤ 80 characters"),
});

export const connectInviteSchema = z.object({
  email: z.string().trim().email("Enter a valid partner email address"),
  externalLimited: z.boolean(),
});

export const scheduledEditSchema = z.object({
  text: z.string().trim().min(1, "Message text is required"),
  postAtIso: z.string().min(1, "Pick a future date and time"),
});
