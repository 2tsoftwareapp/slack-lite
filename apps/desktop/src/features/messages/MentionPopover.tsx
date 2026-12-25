import { useEffect, useMemo, useRef, useState } from "react";
import { AtSign, Search } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { tauriApi } from "@/services/tauri";
import type { WorkspaceUser } from "@/types";

interface MentionPopoverProps {
  workspaceId: string;
  onSelect: (token: string) => void;
  onClose: () => void;
}

const BROADCASTS = [
  { id: "here", label: "@here", desc: "Notify active members in this channel", token: "<!here> " },
  {
    id: "channel",
    label: "@channel",
    desc: "Notify everyone in this channel",
    token: "<!channel> ",
  },
];

export function MentionPopover({ workspaceId, onSelect, onClose }: MentionPopoverProps) {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<WorkspaceUser[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  useDismissibleLayer(true, onClose, containerRef);

  useEffect(() => {
    let cancelled = false;
    void tauriApi
      .listWorkspaceUsers(workspaceId)
      .then((list) => {
        if (!cancelled) setUsers(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users
      .filter((u) => !u.isBot)
      .filter((u) => {
        if (!q) return true;
        return (
          (u.displayName ?? "").toLowerCase().includes(q) ||
          (u.realName ?? "").toLowerCase().includes(q) ||
          (u.username ?? "").toLowerCase().includes(q)
        );
      })
      .slice(0, 15);
  }, [query, users]);

  return (
    <div
      ref={containerRef}
      className="absolute bottom-10 left-0 z-50 w-72 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-2 shadow-xl"
    >
      <div className="mb-1.5 flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-1">
        <Search className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
          }}
          placeholder="Mention someone..."
          className="w-full bg-transparent text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
        />
      </div>

      <div className="max-h-52 space-y-0.5 overflow-y-auto text-xs">
        {BROADCASTS.filter((b) => !query || b.id.includes(query.toLowerCase())).map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => {
              onSelect(b.token);
              onClose();
            }}
            className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
          >
            <span className="font-semibold text-[var(--sl-presence-warn)]">{b.label}</span>
            <span className="truncate pl-2 text-[10px] text-[var(--sl-text-muted)]">{b.desc}</span>
          </button>
        ))}

        {filteredUsers.map((u) => {
          const name = u.displayName || u.realName || u.username || u.id;
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => {
                onSelect(`<@${u.id}|${name}> `);
                onClose();
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <AtSign className="h-3 w-3 shrink-0 text-[var(--sl-text-muted)]" />
              <span className="truncate font-medium">{name}</span>
              {u.username && (
                <span className="truncate text-[11px] text-[var(--sl-text-muted)]">
                  @{u.username}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
