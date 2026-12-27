import { useQuery } from "@tanstack/react-query";
import { Check, Clock, Copy, MessageSquare, User } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { initialsFrom } from "@/components/ui";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { queryKeys } from "@/lib/queryClient";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { useFullEmojiReady } from "@/lib/slackEmoji";
import { type ProfileAnchorRect, useUserProfileStore } from "@/lib/userProfileStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import {
  formatProfileStatus,
  formatUserLocalTime,
  resolveProfileDisplayName,
} from "./userProfileUtils";

interface UserProfilePopoverProps {
  workspaceId: string;
  userId: string;
  fallbackName?: string;
  fallbackAvatar?: string | null;
  anchor: ProfileAnchorRect;
}

/** Slack-style hover/click user profile card anchored to the clicked avatar or name. */
export function UserProfilePopover({
  workspaceId,
  userId,
  fallbackName,
  fallbackAvatar,
  anchor,
}: UserProfilePopoverProps) {
  const openDrawer = useUserProfileStore((s) => s.openDrawer);
  const close = useUserProfileStore((s) => s.close);
  const openDmWithUser = useAppStore((s) => s.openDmWithUser);
  const presence = useRealtimeStore((s) => s.presenceByUser[userId] ?? "away");

  const cardRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [pos, setPos] = useState({ left: anchor.left, top: anchor.bottom + 8 });
  const [copiedId, setCopiedId] = useState(false);

  const profileQuery = useQuery({
    queryKey: queryKeys.userProfile(workspaceId, userId),
    queryFn: () => tauriApi.getUserProfile(workspaceId, userId),
    staleTime: 60_000,
  });

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: close });

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [close]);

  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement) openerRef.current = focused;
  }, []);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxLeft = Math.max(12, window.innerWidth - rect.width - 12);
    const left = Math.min(Math.max(12, anchor.left), maxLeft);
    const fitsBelow = anchor.bottom + 8 + rect.height <= window.innerHeight - 12;
    const top = fitsBelow ? anchor.bottom + 8 : Math.max(12, anchor.top - rect.height - 8);
    setPos({ left, top });
  }, [anchor, profileQuery.data]);

  const profile = profileQuery.data;
  useFullEmojiReady(Boolean(profile?.statusEmoji));
  const displayName = resolveProfileDisplayName(profile, fallbackName);
  const avatar = profile?.avatarUrl ?? fallbackAvatar;
  const status = formatProfileStatus(profile?.statusEmoji, profile?.statusText);
  const localTime = formatUserLocalTime(profile?.tzOffset, profile?.tz);

  const content = (
    <div
      ref={cardRef}
      data-user-profile-popover="true"
      style={{ left: pos.left, top: pos.top }}
      className="fixed z-[110] w-72 overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] text-xs shadow-2xl"
    >
      <div className="flex items-start gap-3 p-4">
        {avatar ? (
          <img
            src={avatar}
            alt={displayName}
            className="h-14 w-14 shrink-0 rounded-lg object-cover"
          />
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-base font-bold text-[var(--sl-text-primary)]">
            {initialsFrom(displayName)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor:
                  presence === "active" ? "var(--sl-presence-online)" : "var(--sl-text-muted)",
              }}
            />
            <p
              data-profile-popover-name="true"
              className="truncate text-sm font-bold text-[var(--sl-text-primary)]"
            >
              {displayName}
            </p>
          </div>
          {profile?.pronouns && (
            <p className="text-[11px] text-[var(--sl-text-muted)]">{profile.pronouns}</p>
          )}
          {profile?.title && (
            <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--sl-text-secondary)]">
              {profile.title}
            </p>
          )}
        </div>
      </div>

      {(status || localTime) && (
        <div className="space-y-1 border-t border-[var(--sl-canvas-border)] px-4 py-2.5 text-[11px] text-[var(--sl-text-secondary)]">
          {status && (
            <p data-profile-popover-status="true" className="truncate">
              {status}
            </p>
          )}
          {localTime && (
            <p className="flex items-center gap-1.5 text-[var(--sl-text-muted)]">
              <Clock className="h-3 w-3 shrink-0" />
              <span>{localTime}</span>
            </p>
          )}
        </div>
      )}

      <div className="flex items-center gap-1.5 border-t border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)]/60 p-2.5">
        <button
          type="button"
          data-profile-popover-dm="true"
          onClick={() => {
            close();
            void openDmWithUser(userId);
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Message
        </button>
        <button
          type="button"
          data-profile-open-drawer="true"
          onClick={() => {
            // The popover button unmounts when the drawer opens.
            openerRef.current?.focus();
            openDrawer({ workspaceId, userId, fallbackName, fallbackAvatar });
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <User className="h-3.5 w-3.5" />
          Full profile
        </button>
        <button
          type="button"
          data-profile-copy-id="true"
          title={`Copy member ID (${userId})`}
          onClick={() => {
            void navigator.clipboard?.writeText(userId);
            setCopiedId(true);
            window.setTimeout(() => setCopiedId(false), 1500);
          }}
          className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          {copiedId ? (
            <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
}
