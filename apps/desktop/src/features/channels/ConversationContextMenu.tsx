import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, BellOff, CheckCheck, Columns2, Copy, Link2, LogOut, Star } from "lucide-react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import type { Conversation } from "@/types";

interface ConversationContextMenuProps {
  x: number;
  y: number;
  conversation: Conversation;
  workspaceUrl?: string | null;
  starred: boolean;
  muted: boolean;
  onClose: () => void;
  onMarkRead: () => void;
  onOpenSplit: () => void;
  onToggleStar: () => void;
  onToggleMute: () => void;
  onLeave: () => void;
}

export function ConversationContextMenu({
  x,
  y,
  conversation,
  workspaceUrl,
  starred,
  muted,
  onClose,
  onMarkRead,
  onOpenSplit,
  onToggleStar,
  onToggleMute,
  onLeave,
}: ConversationContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: y, left: x });

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const margin = 8;
    const left = Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin));
    const flipUp = y + rect.height + margin > window.innerHeight;
    const top = flipUp
      ? Math.max(margin, y - rect.height)
      : Math.min(y, window.innerHeight - rect.height - margin);
    setPos({ top, left });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [onClose]);

  const isDm = conversation.conversationType === "im" || conversation.conversationType === "mpim";
  const baseUrl = (workspaceUrl || "https://app.slack.com").replace(/\/+$/, "");
  const channelLink = `${baseUrl}/archives/${conversation.id}`;

  const itemCls =
    "flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]";

  const menu = (
    <div
      ref={ref}
      style={{ top: pos.top, left: pos.left }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-[120] w-52 overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] py-1 shadow-xl"
    >
      {(conversation.hasUnreads || conversation.mentionCount > 0) && (
        <button
          type="button"
          onClick={() => {
            onMarkRead();
            onClose();
          }}
          className={itemCls}
        >
          <CheckCheck className="h-3.5 w-3.5" />
          Mark as read
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          onOpenSplit();
          onClose();
        }}
        className={itemCls}
      >
        <Columns2 className="h-3.5 w-3.5" />
        Open in split view
      </button>
      <button
        type="button"
        onClick={() => {
          onToggleStar();
          onClose();
        }}
        className={itemCls}
      >
        <Star className="h-3.5 w-3.5" fill={starred ? "currentColor" : "none"} />
        {starred ? "Remove from Starred" : "Add to Starred"}
      </button>
      <button
        type="button"
        onClick={() => {
          onToggleMute();
          onClose();
        }}
        className={itemCls}
      >
        {muted ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
        {muted ? "Unmute conversation" : "Mute conversation"}
      </button>
      <div className="my-1 h-px bg-[var(--sl-canvas-border)]" />
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(conversation.name);
          onClose();
        }}
        className={itemCls}
      >
        <Copy className="h-3.5 w-3.5" />
        Copy name
      </button>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(channelLink);
          onClose();
        }}
        className={itemCls}
      >
        <Link2 className="h-3.5 w-3.5" />
        Copy link
      </button>
      <div className="my-1 h-px bg-[var(--sl-canvas-border)]" />
      <button
        type="button"
        onClick={() => {
          onLeave();
          onClose();
        }}
        className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-xs text-[var(--sl-danger-text)] hover:bg-[var(--sl-danger-bg)]"
      >
        <LogOut className="h-3.5 w-3.5" />
        {isDm ? "Close conversation" : "Leave channel"}
      </button>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(menu, document.body) : menu;
}
