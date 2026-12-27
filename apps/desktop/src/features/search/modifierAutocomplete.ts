import { formatConversationName } from "@/features/channels/formatConversationName";
import { normalizeText } from "@/lib/searchHits";
import type { Conversation, WorkspaceUser } from "@/types";
import {
  buildDatePresets,
  HAS_MODIFIER_OPTIONS,
  IS_MODIFIER_OPTIONS,
  MODIFIER_DEFS,
  type SearchModifierKey,
} from "./searchModifiers";

export interface ModifierSuggestion {
  id: string;
  kind: "key" | "value";
  key: SearchModifierKey;
  label: string;
  description: string;
  /** Replacement text for the trailing active token (includes trailing space when complete). */
  insertToken: string;
}

const ACTIVE_VALUE_RE = /(?:^|\s)(in|from|has|is|before|after|on):(\S*)$/i;
const ACTIVE_KEY_RE = /(?:^|\s)([a-z]{1,6})$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SUGGESTIONS = 6;

/** Replaces the active trailing token in `query` with `insertToken`. */
export function applyModifierSuggestion(query: string, insertToken: string): string {
  const valMatch = ACTIVE_VALUE_RE.exec(query);
  if (valMatch) {
    const start = query.length - valMatch[0].length + (valMatch[0].startsWith(" ") ? 1 : 0);
    return `${query.slice(0, start)}${insertToken}`;
  }
  const keyMatch = ACTIVE_KEY_RE.exec(query);
  if (keyMatch) {
    const start = query.length - keyMatch[1].length;
    return `${query.slice(0, start)}${insertToken}`;
  }
  const trimmedEnd = query.trimEnd();
  return trimmedEnd ? `${trimmedEnd} ${insertToken}` : insertToken;
}

/** Appends a modifier prefix (`from:`, `in:`, etc.) when clicked from the quick-insert bar. */
export function appendModifierPrefix(query: string, key: SearchModifierKey): string {
  const trimmed = query.trimEnd();
  if (ACTIVE_VALUE_RE.test(trimmed)) {
    return applyModifierSuggestion(trimmed, `${key}:`);
  }
  return trimmed ? `${trimmed} ${key}:` : `${key}:`;
}

/** Computes live modifier autocomplete suggestions for the trailing token in `query`. */
export function getModifierSuggestions(
  query: string,
  conversations: Conversation[],
  users: WorkspaceUser[],
  now: Date = new Date(),
): ModifierSuggestion[] {
  const valMatch = ACTIVE_VALUE_RE.exec(query);
  if (valMatch) {
    const key = valMatch[1].toLowerCase() as SearchModifierKey;
    const rawNeedle = valMatch[2];
    const needle = normalizeText(rawNeedle.replace(/^[#@]/, ""));

    if (key === "in") {
      return conversations
        .filter((c) => {
          const name = normalizeText(c.name);
          const formatted = normalizeText(formatConversationName(c));
          return !needle || name.includes(needle) || formatted.includes(needle);
        })
        .slice(0, MAX_SUGGESTIONS)
        .map((c) => {
          const slug = c.conversationType === "im" ? c.name : `#${c.name}`;
          return {
            id: `in:${c.id}`,
            kind: "value",
            key: "in",
            label: formatConversationName(c),
            description: c.conversationType === "im" ? "Direct message" : "Channel",
            insertToken: `in:${slug} `,
          };
        });
    }

    if (key === "from") {
      return users
        .filter((u) => {
          if (!needle) return true;
          return (
            normalizeText(u.displayName ?? "").includes(needle) ||
            normalizeText(u.realName ?? "").includes(needle) ||
            normalizeText(u.username ?? "").includes(needle)
          );
        })
        .slice(0, MAX_SUGGESTIONS)
        .map((u) => {
          const handle = (u.username || u.displayName || u.realName || u.id).replace(/\s+/g, "");
          return {
            id: `from:${u.id}`,
            kind: "value",
            key: "from",
            label: u.displayName || u.realName || handle,
            description: `@${handle}`,
            insertToken: `from:@${handle} `,
          };
        });
    }

    if (key === "has" || key === "is") {
      const pool = key === "has" ? HAS_MODIFIER_OPTIONS : IS_MODIFIER_OPTIONS;
      return pool
        .filter((opt) => !needle || opt.value.includes(needle))
        .map((opt) => ({
          id: `${key}:${opt.value}`,
          kind: "value",
          key,
          label: opt.label,
          description: opt.description,
          insertToken: `${key}:${opt.value} `,
        }));
    }

    // Date modifiers: before:, after:, on:
    const presets = buildDatePresets(now)
      .filter((p) => !needle || p.value.includes(needle) || normalizeText(p.label).includes(needle))
      .map(
        (p): ModifierSuggestion => ({
          id: `${key}:${p.value}`,
          kind: "value",
          key,
          label: `${key}:${p.value}`,
          description: p.label,
          insertToken: `${key}:${p.value} `,
        }),
      );
    if (ISO_DATE_RE.test(rawNeedle) && !presets.some((p) => p.id === `${key}:${rawNeedle}`)) {
      presets.unshift({
        id: `${key}:${rawNeedle}`,
        kind: "value",
        key,
        label: `${key}:${rawNeedle}`,
        description: "Custom date",
        insertToken: `${key}:${rawNeedle} `,
      });
    }
    return presets.slice(0, MAX_SUGGESTIONS);
  }

  // Suggest modifier keys only when user types 2+ letters matching a modifier key prefix (e.g. "fr", "bef", "has").
  const keyMatch = ACTIVE_KEY_RE.exec(query);
  if (keyMatch && keyMatch[1].length >= 2) {
    const prefix = keyMatch[1].toLowerCase();
    return MODIFIER_DEFS.filter((def) => def.key.startsWith(prefix)).map((def) => ({
      id: `key:${def.key}`,
      kind: "key",
      key: def.key,
      label: `${def.label}${def.placeholder}`,
      description: def.description,
      insertToken: `${def.key}:`,
    }));
  }

  return [];
}
