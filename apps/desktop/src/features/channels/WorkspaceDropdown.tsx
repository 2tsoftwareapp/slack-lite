import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Plus, RefreshCw, Settings, SquarePen } from "lucide-react";
import { cn, initialsFrom } from "@/components/ui";
import { KEYS, formatShortcut } from "@/lib/keyboard";
import { useKeyListener } from "@/hooks/useKeyListener";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { tauriApi } from "@/services/tauri";
import type { SessionStatus, Workspace } from "@/types";

interface WorkspaceDropdownProps {
  activeWorkspace: Workspace;
  workspaces: Workspace[];
  sessionStatus: SessionStatus | null;
  loadingConversations: boolean;
  onSelectWorkspace: (workspaceId: string) => void;
  onRefresh: () => void;
  onCompose: () => void;
  onOpenSettings: () => void;
  onOpenImport: () => void;
}

export function WorkspaceDropdown({
  activeWorkspace,
  workspaces,
  sessionStatus,
  loadingConversations,
  onSelectWorkspace,
  onRefresh,
  onCompose,
  onOpenSettings,
  onOpenImport,
}: WorkspaceDropdownProps) {
  const [open, setOpen] = useState(false);
  const [updatingPresence, setUpdatingPresence] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const ownPresence = useRealtimeStore((s) =>
    activeWorkspace.userId ? s.presenceByUser[activeWorkspace.userId] : undefined,
  );
  const isAway = ownPresence === "away";

  const handleTogglePresence = async () => {
    if (updatingPresence) return;
    const target = isAway ? "auto" : "away";
    setUpdatingPresence(true);
    try {
      const next = await tauriApi.setUserPresence(activeWorkspace.id, target);
      if (activeWorkspace.userId) {
        useRealtimeStore.getState().setPresence(activeWorkspace.userId, next);
      }
    } finally {
      setUpdatingPresence(false);
    }
  };

  useKeyListener({
    key: KEYS.ESCAPE,
    allowInInput: true,
    enabled: open,
    handler: () => setOpen(false),
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const healthColor =
    sessionStatus?.health === "valid"
      ? "var(--sl-presence-online)"
      : sessionStatus?.health === "expired"
        ? "var(--sl-presence-error)"
        : "var(--sl-presence-warn)";

  return (
    <div
      ref={containerRef}
      className="relative flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-sidebar-border)] px-3"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-[var(--sl-sidebar-hover)]"
      >
        <span className="truncate text-[15px] font-bold tracking-tight text-[var(--sl-sidebar-text)]">
          {activeWorkspace.name}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--sl-sidebar-text-muted)]" />
        <span
          title={`Session: ${sessionStatus?.health ?? "checking"}`}
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: healthColor }}
        />
      </button>

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          title="Sync channels & DMs from Slack"
          onClick={onRefresh}
          disabled={loadingConversations}
          className="rounded-md p-1.5 text-[var(--sl-sidebar-text-muted)] hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)] disabled:opacity-40"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loadingConversations && "animate-spin")} />
        </button>
        <button
          type="button"
          title="Workspace settings & themes"
          onClick={onOpenSettings}
          className="rounded-md p-1.5 text-[var(--sl-sidebar-text-muted)] hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)]"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="New message"
          onClick={onCompose}
          className="rounded-md p-1.5 text-[var(--sl-sidebar-text-muted)] hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)]"
        >
          <SquarePen className="h-3.5 w-3.5" />
        </button>
      </div>

      {open && (
        <div className="absolute top-11 left-2 z-40 w-72 overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] py-1.5 text-[var(--sl-text-primary)] shadow-lg">
          <div className="border-b border-[var(--sl-canvas-border)] px-3.5 py-2">
            <p className="truncate text-sm font-bold">{activeWorkspace.name}</p>
            <p className="truncate text-xs text-[var(--sl-text-muted)]">
              {activeWorkspace.domain ? `${activeWorkspace.domain}.slack.com` : activeWorkspace.id}
              {activeWorkspace.userName ? ` · @${activeWorkspace.userName}` : ""}
            </p>
            <button
              type="button"
              disabled={updatingPresence}
              onClick={() => void handleTogglePresence()}
              className="mt-2 flex w-full items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
            >
              <span
                className={cn(
                  "h-2.5 w-2.5 shrink-0 rounded-full border",
                  isAway
                    ? "border-[var(--sl-text-muted)] bg-transparent"
                    : "border-transparent bg-[var(--sl-presence-online)]",
                )}
              />
              <span>
                {updatingPresence
                  ? "Updating status…"
                  : isAway
                    ? "Set yourself as active"
                    : "Set yourself as away"}
              </span>
            </button>
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {workspaces.map((ws, index) => {
              const isCurrent = ws.id === activeWorkspace.id;
              const shortcut =
                index < 9 ? formatShortcut({ key: String(index + 1), alt: true }) : null;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    if (!isCurrent) onSelectWorkspace(ws.id);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left transition-colors hover:bg-[var(--sl-canvas-hover)]"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[var(--sl-badge-bg)] text-xs font-bold text-[var(--sl-text-primary)]">
                    {ws.iconUrl ? (
                      <img src={ws.iconUrl} alt={ws.name} className="h-full w-full object-cover" />
                    ) : (
                      initialsFrom(ws.name)
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">{ws.name}</p>
                    <p className="truncate text-[11px] text-[var(--sl-text-muted)]">
                      {ws.domain ? `${ws.domain}.slack.com` : ws.id}
                    </p>
                  </div>
                  {isCurrent ? (
                    <Check className="h-4 w-4 shrink-0 text-[var(--sl-presence-online)]" />
                  ) : shortcut ? (
                    <kbd className="font-mono text-[10px] text-[var(--sl-text-muted)]">
                      {shortcut}
                    </kbd>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="border-t border-[var(--sl-canvas-border)] pt-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenImport();
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              <Plus className="h-4 w-4" />
              Add or re-import workspace
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSettings();
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              <Settings className="h-4 w-4" />
              Preferences &amp; themes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
