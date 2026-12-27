import { Check, ChevronDown, Hash, Lock, Search, User } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import type { Conversation } from "@/types";

interface ChannelDropdownProps {
  conversations: Conversation[];
  value: string;
  onChange: (channelId: string) => void;
  placeholder?: string;
}

/** Custom Slack-styled searchable channel/DM selector (replaces native HTML <select>). */
export function ChannelDropdown({
  conversations,
  value,
  onChange,
  placeholder = "Select a channel...",
}: ChannelDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useKeyListener({
    key: KEYS.ESCAPE,
    allowInInput: true,
    enabled: open,
    handler: () => setOpen(false),
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const selected = useMemo(
    () => conversations.find((c) => c.id === value) ?? null,
    [conversations, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.name.toLowerCase().includes(q));
  }, [conversations, query]);

  const renderIcon = (conv: Conversation) => {
    if (conv.conversationType === "im") return <User className="h-3 w-3 shrink-0 opacity-70" />;
    if (conv.conversationType === "private_channel")
      return <Lock className="h-3 w-3 shrink-0 opacity-70" />;
    return <Hash className="h-3 w-3 shrink-0 opacity-70" />;
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        data-file-share-channel="true"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setQuery("");
        }}
        className="flex w-full items-center justify-between gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-left text-xs text-[var(--sl-text-primary)] transition-colors hover:border-[var(--sl-link)]/70 focus:border-[var(--sl-link)] focus:outline-none"
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {selected ? (
            <>
              {renderIcon(selected)}
              <span className="truncate">{selected.name}</span>
            </>
          ) : (
            <span className="text-[var(--sl-text-muted)]">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          data-channel-dropdown-menu="true"
          className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] shadow-xl"
        >
          <div className="relative border-b border-[var(--sl-canvas-border)] p-1.5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--sl-text-muted)]" />
            <input
              autoFocus
              data-channel-dropdown-search="true"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter channels..."
              className="w-full rounded bg-[var(--sl-canvas-bg)] py-1 pl-7 pr-2 text-[11px] text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:outline-none"
            />
          </div>

          <div className="max-h-44 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <p className="px-2 py-3 text-center text-[11px] text-[var(--sl-text-muted)]">
                No matching channels
              </p>
            ) : (
              filtered.map((conv) => {
                const isSelected = conv.id === value;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-channel-option={conv.id}
                    onClick={() => {
                      onChange(conv.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors ${
                      isSelected
                        ? "bg-[var(--sl-canvas-hover)] font-medium text-[var(--sl-text-primary)]"
                        : "text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5 truncate">
                      {renderIcon(conv)}
                      <span className="truncate">{conv.name}</span>
                    </span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--sl-link)]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
