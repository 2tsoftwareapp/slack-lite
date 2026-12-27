import { Calendar, Hash, Paperclip, Search, Sparkles, User } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { normalizeText } from "@/lib/searchHits";
import type { Conversation, WorkspaceUser } from "@/types";
import {
  buildDatePresets,
  HAS_MODIFIER_OPTIONS,
  IS_MODIFIER_OPTIONS,
  type SearchModifierKey,
} from "./searchModifiers";

export type FilterPopoverKind = "from" | "in" | "has" | "date";

interface SearchFilterPopoverProps {
  kind: FilterPopoverKind;
  conversations: Conversation[];
  users: WorkspaceUser[];
  onSelect: (key: SearchModifierKey, value: string) => void;
  onClose: () => void;
}

export function ModifierGlyph({ kind }: { kind: SearchModifierKey }) {
  const cls = "h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]";
  if (kind === "in") return <Hash className={cls} />;
  if (kind === "from") return <User className={cls} />;
  if (kind === "has") return <Paperclip className={cls} />;
  if (kind === "is") return <Sparkles className={cls} />;
  return <Calendar className={cls} />;
}

/** Custom Slack-styled filter picker popover (zero native <select>). */
export function SearchFilterPopover({
  kind,
  conversations,
  users,
  onSelect,
  onClose,
}: SearchFilterPopoverProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [needle, setNeedle] = useState("");
  const [dateOp, setDateOp] = useState<"after" | "before" | "on">("after");
  const [customDate, setCustomDate] = useState("");

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose }, { enabled: true });

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [onClose]);

  const filteredChannels = useMemo(() => {
    const q = normalizeText(needle.replace(/^#/, ""));
    return conversations
      .filter((c) => !q || normalizeText(formatConversationName(c)).includes(q))
      .slice(0, 8);
  }, [conversations, needle]);

  const filteredUsers = useMemo(() => {
    const q = normalizeText(needle.replace(/^@/, ""));
    return users
      .filter((u) => {
        if (!q) return true;
        return (
          normalizeText(u.displayName ?? "").includes(q) ||
          normalizeText(u.realName ?? "").includes(q) ||
          normalizeText(u.username ?? "").includes(q)
        );
      })
      .slice(0, 8);
  }, [users, needle]);

  const datePresets = useMemo(() => buildDatePresets(), []);

  return (
    <div
      ref={rootRef}
      data-search-filter-popover={kind}
      className="absolute top-full left-0 z-40 mt-1.5 w-64 overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] shadow-xl"
    >
      {(kind === "in" || kind === "from") && (
        <div className="border-b border-[var(--sl-canvas-border)] p-2">
          <div className="flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-1 text-xs">
            <Search className="h-3 w-3 shrink-0 text-[var(--sl-text-muted)]" />
            <input
              autoFocus
              value={needle}
              onChange={(e) => setNeedle(e.target.value)}
              placeholder={kind === "in" ? "Filter channels..." : "Filter people..."}
              className="min-w-0 flex-1 bg-transparent text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
            />
          </div>
        </div>
      )}

      {kind === "in" && (
        <div className="max-h-56 overflow-y-auto py-1">
          {filteredChannels.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[var(--sl-text-muted)]">No matching channels.</p>
          ) : (
            filteredChannels.map((c) => {
              const slug = c.conversationType === "im" ? c.name : `#${c.name}`;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelect("in", slug)}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
                >
                  <Hash className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
                  <span className="truncate">{formatConversationName(c)}</span>
                </button>
              );
            })
          )}
        </div>
      )}

      {kind === "from" && (
        <div className="max-h-56 overflow-y-auto py-1">
          {filteredUsers.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[var(--sl-text-muted)]">No matching people.</p>
          ) : (
            filteredUsers.map((u) => {
              const handle = (u.username || u.displayName || u.realName || u.id).replace(
                /\s+/g,
                "",
              );
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSelect("from", `@${handle}`)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
                >
                  <span className="truncate font-medium">
                    {u.displayName || u.realName || handle}
                  </span>
                  <span className="shrink-0 text-[11px] text-[var(--sl-text-muted)]">
                    @{handle}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}

      {kind === "has" && (
        <div className="py-1">
          {HAS_MODIFIER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSelect("has", opt.value)}
              className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <span className="font-medium">{opt.label}</span>
              <span className="truncate text-[11px] text-[var(--sl-text-muted)]">
                {opt.description}
              </span>
            </button>
          ))}
          <div className="my-1 border-t border-[var(--sl-canvas-border)]" />
          {IS_MODIFIER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSelect("is", opt.value)}
              className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <span className="font-medium">{opt.label}</span>
              <span className="truncate text-[11px] text-[var(--sl-text-muted)]">
                {opt.description}
              </span>
            </button>
          ))}
        </div>
      )}

      {kind === "date" && (
        <div className="space-y-2 p-2.5">
          <div className="flex rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-0.5 text-[11px]">
            {(["after", "before", "on"] as const).map((op) => (
              <button
                key={op}
                type="button"
                onClick={() => setDateOp(op)}
                className={
                  dateOp === op
                    ? "flex-1 rounded bg-[var(--sl-canvas-surface)] py-1 font-semibold text-[var(--sl-text-primary)]"
                    : "flex-1 rounded py-1 text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
                }
              >
                {op}:
              </button>
            ))}
          </div>
          <div className="space-y-0.5">
            {datePresets.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => onSelect(dateOp, p.value)}
                className="flex w-full items-center justify-between rounded px-2 py-1 text-xs text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
              >
                <span>{p.label}</span>
                <span className="font-mono text-[11px] text-[var(--sl-text-muted)]">{p.value}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 border-t border-[var(--sl-canvas-border)] pt-2">
            <input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="min-w-0 flex-1 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-1 text-xs text-[var(--sl-text-primary)] focus:outline-none"
            />
            <button
              type="button"
              disabled={!customDate}
              onClick={() => customDate && onSelect(dateOp, customDate)}
              className="rounded bg-[var(--sl-accent)] px-2.5 py-1 text-xs font-medium text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-40"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
