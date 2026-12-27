import { normalizeText, type SearchHit } from "@/lib/searchHits";
import type { Conversation, WorkspaceFileItem, WorkspaceUser } from "@/types";

export type SearchModifierKey =
  "in" | "from" | "has" | "is" | "before" | "after" | "on" | "exclude";

export interface SearchModifier {
  key: SearchModifierKey;
  value: string;
  raw: string;
}

export interface ModifierDefinition {
  key: SearchModifierKey;
  label: string;
  description: string;
  placeholder: string;
}

export interface ModifierValueOption {
  value: string;
  label: string;
  description: string;
}

export const MODIFIER_DEFS: readonly ModifierDefinition[] = [
  { key: "in", label: "in:", description: "Search in a specific channel", placeholder: "#channel" },
  { key: "from", label: "from:", description: "Messages from a person", placeholder: "@person" },
  {
    key: "has",
    label: "has:",
    description: "Has link, file, reaction, pin, or star",
    placeholder: "file",
  },
  {
    key: "is",
    label: "is:",
    description: "Filter by thread, saved, or pinned",
    placeholder: "thread",
  },
  {
    key: "after",
    label: "after:",
    description: "Messages sent after a date",
    placeholder: "YYYY-MM-DD",
  },
  {
    key: "before",
    label: "before:",
    description: "Messages sent before a date",
    placeholder: "YYYY-MM-DD",
  },
  {
    key: "on",
    label: "on:",
    description: "Messages sent on a specific date",
    placeholder: "YYYY-MM-DD",
  },
];

export const HAS_MODIFIER_OPTIONS: readonly ModifierValueOption[] = [
  { value: "file", label: "has:file", description: "Messages with file attachments" },
  { value: "link", label: "has:link", description: "Messages containing a URL" },
  { value: "reaction", label: "has:reaction", description: "Messages with emoji reactions" },
  { value: "pin", label: "has:pin", description: "Pinned messages" },
  { value: "star", label: "has:star", description: "Saved / starred messages" },
];

export const IS_MODIFIER_OPTIONS: readonly ModifierValueOption[] = [
  { value: "thread", label: "is:thread", description: "Thread replies or threaded posts" },
  { value: "saved", label: "is:saved", description: "Saved for later" },
  { value: "pinned", label: "is:pinned", description: "Pinned in channel" },
];

const MODIFIER_REGEX = /^(in|from|has|is|before|after|on):(\S+)$/i;
const EXCLUDE_REGEX = /^-([a-z0-9_@#.-]+)$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Formats a Date as local YYYY-MM-DD for Slack date modifiers. */
export function formatModifierDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function buildDatePresets(now: Date = new Date()): ModifierValueOption[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const shift = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - days);
    return formatModifierDate(d);
  };
  return [
    { value: shift(0), label: "Today", description: shift(0) },
    { value: shift(1), label: "Yesterday", description: shift(1) },
    { value: shift(7), label: "7 days ago", description: shift(7) },
    { value: shift(30), label: "30 days ago", description: shift(30) },
  ];
}

/** Splits a Slack search query into structured modifier chips and remaining free text. */
export function parseSearchQuery(query: string): {
  modifiers: SearchModifier[];
  freeText: string;
} {
  const modifiers: SearchModifier[] = [];
  const freeParts: string[] = [];
  for (const part of query.trim().split(/\s+/)) {
    if (!part) continue;
    const match = MODIFIER_REGEX.exec(part);
    if (match) {
      modifiers.push({
        key: match[1].toLowerCase() as SearchModifierKey,
        value: match[2],
        raw: part,
      });
    } else if (EXCLUDE_REGEX.test(part)) {
      modifiers.push({
        key: "exclude",
        value: part.slice(1),
        raw: part,
      });
    } else {
      freeParts.push(part);
    }
  }
  return { modifiers, freeText: freeParts.join(" ") };
}

/** Removes the modifier at `index` from the query string. */
export function removeModifierFromQuery(query: string, index: number): string {
  const { modifiers, freeText } = parseSearchQuery(query);
  const next = modifiers.filter((_, i) => i !== index).map((m) => m.raw);
  return [...next, ...(freeText ? [freeText] : [])].join(" ").trim();
}

/** Removes all modifiers, keeping only free text. */
export function clearModifiersFromQuery(query: string): string {
  return parseSearchQuery(query).freeText;
}

/** Adds or replaces a modifier token cleanly in the query string. */
export function addModifierToQuery(query: string, key: SearchModifierKey, value: string): string {
  const cleanVal = value.trim();
  if (!cleanVal) return query;
  const token = `${key}:${cleanVal}`;
  const { modifiers, freeText } = parseSearchQuery(query);
  const duplicate = modifiers.some(
    (m) => m.key === key && m.value.toLowerCase() === cleanVal.toLowerCase(),
  );
  if (duplicate) return query.trim();
  // Date bounds (before/after/on) are single-valued; replace existing of same key.
  const replaceSameKey = key === "before" || key === "after" || key === "on";
  const kept = replaceSameKey ? modifiers.filter((m) => m.key !== key) : modifiers;
  return [...kept.map((m) => m.raw), token, ...(freeText ? [freeText] : [])].join(" ").trim();
}

function parseDateBoundsMs(value: string): { startMs: number; endMs: number } | null {
  if (!ISO_DATE_REGEX.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const start = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
  const end = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
  return Number.isFinite(start) ? { startMs: start, endMs: end } : null;
}

function matchesDateModifier(createdAtSec: number, mod: SearchModifier): boolean {
  const bounds = parseDateBoundsMs(mod.value);
  if (!bounds) return true;
  const ms = createdAtSec * 1000;
  if (mod.key === "before") return ms < bounds.startMs;
  if (mod.key === "after") return ms > bounds.endMs;
  if (mod.key === "on") return ms >= bounds.startMs && ms <= bounds.endMs;
  return true;
}

function matchesChannelValue(channel: Conversation | undefined, rawVal: string): boolean {
  if (!channel) return false;
  const needle = normalizeText(rawVal.replace(/^#/, ""));
  const name = normalizeText(channel.name);
  return name === needle || name.includes(needle) || channel.id.toLowerCase() === needle;
}

function matchesUserValue(
  userId: string | null | undefined,
  userName: string | null | undefined,
  usersById: Map<string, WorkspaceUser>,
  rawVal: string,
): boolean {
  const needle = normalizeText(rawVal.replace(/^@/, ""));
  if (!needle) return true;
  if (userId && userId.toLowerCase() === needle) return true;
  if (userName && normalizeText(userName).includes(needle)) return true;
  const user = userId ? usersById.get(userId) : undefined;
  if (!user) return false;
  return (
    normalizeText(user.username ?? "").includes(needle) ||
    normalizeText(user.displayName ?? "").includes(needle) ||
    normalizeText(user.realName ?? "").includes(needle)
  );
}

/** Client-side Slack modifier filtering so local FTS5 & merged hits honor every modifier. */
export function matchesSearchModifiers(
  hit: SearchHit,
  modifiers: SearchModifier[],
  channelsById: Map<string, Conversation>,
  usersById: Map<string, WorkspaceUser>,
  savedKeys?: Set<string>,
): boolean {
  if (modifiers.length === 0) return true;
  const m = hit.message;
  const msgKey = `${m.channelId}:${m.ts}`;
  return modifiers.every((mod) => {
    switch (mod.key) {
      case "in":
        return matchesChannelValue(channelsById.get(m.channelId), mod.value);
      case "from":
        return matchesUserValue(m.userId, m.userName, usersById, mod.value);
      case "has": {
        const v = mod.value.toLowerCase();
        if (v === "file") return m.files.length > 0;
        if (v === "link") return /https?:\/\//i.test(m.text);
        if (v === "reaction") return m.reactions.length > 0;
        if (v === "star") return savedKeys ? savedKeys.has(msgKey) : hit.source !== "local";
        if (v === "pin") return hit.source !== "local";
        return true;
      }
      case "is": {
        const v = mod.value.toLowerCase();
        if (v === "thread") return Boolean(m.threadTs) || m.replyCount > 0;
        if (v === "saved") return savedKeys ? savedKeys.has(msgKey) : hit.source !== "local";
        if (v === "pinned") return hit.source !== "local";
        return true;
      }
      case "before":
      case "after":
      case "on":
        return matchesDateModifier(m.createdAt, mod);
      case "exclude":
        return !normalizeText(m.text).includes(normalizeText(mod.value));
    }
  });
}

/** Applies applicable modifiers (`in:`, `from:`, date bounds) to unified file/canvas results. */
export function matchesFileModifiers(
  item: WorkspaceFileItem,
  modifiers: SearchModifier[],
  channelsById: Map<string, Conversation>,
  usersById: Map<string, WorkspaceUser>,
): boolean {
  if (modifiers.length === 0) return true;
  return modifiers.every((mod) => {
    switch (mod.key) {
      case "in":
        return matchesChannelValue(channelsById.get(item.channelId), mod.value);
      case "from":
        return matchesUserValue(null, item.userName, usersById, mod.value);
      case "before":
      case "after":
      case "on":
        return matchesDateModifier(item.createdAt, mod);
      case "exclude":
        return !normalizeText(`${item.file.title ?? ""} ${item.file.name}`).includes(
          normalizeText(mod.value),
        );
      default:
        return true;
    }
  });
}
