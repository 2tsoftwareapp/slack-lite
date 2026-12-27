import { useQuery } from "@tanstack/react-query";
import {
  Check,
  Clock,
  Copy,
  Loader2,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Shield,
  X,
} from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { initialsFrom } from "@/components/ui";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { queryKeys } from "@/lib/queryClient";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { useFullEmojiReady } from "@/lib/slackEmoji";
import { useUserProfileStore } from "@/lib/userProfileStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { EditProfileModal } from "./EditProfileModal";
import {
  formatProfileStatus,
  formatUserLocalTime,
  resolveProfileDisplayName,
} from "./userProfileUtils";

interface UserProfileDrawerProps {
  workspaceId: string;
  userId: string;
  fallbackName?: string;
  fallbackAvatar?: string | null;
}

/** Right-hand slide-over Slack Profile Drawer showing full user details, contact info & custom fields. */
export function UserProfileDrawer({
  workspaceId,
  userId,
  fallbackName,
  fallbackAvatar,
}: UserProfileDrawerProps) {
  const close = useUserProfileStore((s) => s.close);
  const openDmWithUser = useAppStore((s) => s.openDmWithUser);
  const ownUserId = useAppStore(
    (s) => s.workspaces.find((w) => w.id === workspaceId)?.userId ?? null,
  );
  const presence = useRealtimeStore((s) => s.presenceByUser[userId] ?? "away");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const isOwnProfile = Boolean(ownUserId && ownUserId === userId);

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, enabled: !editing, handler: close });

  const profileQuery = useQuery({
    queryKey: queryKeys.userProfile(workspaceId, userId),
    queryFn: () => tauriApi.getUserProfile(workspaceId, userId),
    staleTime: 60_000,
  });

  const copyValue = (key: string, val: string) => {
    void navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const profile = profileQuery.data;
  useFullEmojiReady(Boolean(profile?.statusEmoji));
  const displayName = resolveProfileDisplayName(profile, fallbackName);
  const avatar = profile?.avatarUrl ?? fallbackAvatar;
  const status = formatProfileStatus(profile?.statusEmoji, profile?.statusText);
  const localTime = formatUserLocalTime(profile?.tzOffset, profile?.tz);

  const drawer = (
    <div
      data-user-profile-drawer="true"
      className="fixed inset-0 z-[115] flex justify-end bg-black/35"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <aside className="flex h-full w-80 max-w-[92vw] flex-col border-l border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] text-xs shadow-2xl">
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] px-4">
          <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Profile</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close profile"
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <div className="flex flex-col items-center text-center">
            {avatar ? (
              <img
                src={avatar}
                alt={displayName}
                className="h-44 w-44 rounded-xl object-cover shadow-md"
              />
            ) : (
              <div className="flex h-44 w-44 items-center justify-center rounded-xl bg-[var(--sl-badge-bg)] text-4xl font-bold text-[var(--sl-text-primary)]">
                {initialsFrom(displayName)}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3
                data-profile-drawer-name="true"
                className="text-base font-bold text-[var(--sl-text-primary)]"
              >
                {displayName}
              </h3>
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor:
                    presence === "active" ? "var(--sl-presence-online)" : "var(--sl-text-muted)",
                }}
              />
              {profile?.isAdmin && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--sl-text-secondary)]">
                  <Shield className="h-2.5 w-2.5" /> Admin
                </span>
              )}
            </div>
            {profile?.realName && profile.realName !== displayName && (
              <p className="text-[var(--sl-text-muted)]">{profile.realName}</p>
            )}
            {profile?.pronouns && (
              <p className="text-[11px] text-[var(--sl-text-muted)]">{profile.pronouns}</p>
            )}
            {profile?.title && (
              <p
                data-profile-drawer-title="true"
                className="pt-0.5 text-[var(--sl-text-secondary)]"
              >
                {profile.title}
              </p>
            )}
          </div>

          <div className="flex gap-2">
            {isOwnProfile ? (
              <button
                type="button"
                data-profile-edit-btn="true"
                onClick={() => setEditing(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-1.5 font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit profile
              </button>
            ) : (
              <button
                type="button"
                data-profile-drawer-dm="true"
                onClick={() => {
                  close();
                  void openDmWithUser(userId);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-1.5 font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Message
              </button>
            )}
            <button
              type="button"
              data-profile-drawer-copy-id="true"
              onClick={() => copyValue("id", userId)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              {copiedKey === "id" ? (
                <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === "id" ? "Copied" : "Copy ID"}
            </button>
          </div>

          {profileQuery.isLoading ? (
            <div className="flex items-center gap-2 py-2 text-[var(--sl-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading profile...
            </div>
          ) : (
            <>
              {(status || localTime) && (
                <div className="space-y-1.5 border-t border-[var(--sl-canvas-border)] pt-4">
                  {status && <p className="text-[var(--sl-text-primary)]">{status}</p>}
                  {localTime && (
                    <p className="flex items-center gap-2 text-[var(--sl-text-secondary)]">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
                      <span>
                        {localTime}
                        {profile?.tzLabel ? ` (${profile.tzLabel})` : ""}
                      </span>
                    </p>
                  )}
                </div>
              )}

              {(profile?.email || profile?.phone) && (
                <div className="space-y-2 border-t border-[var(--sl-canvas-border)] pt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
                    Contact information
                  </p>
                  {profile.email && (
                    <button
                      type="button"
                      onClick={() => copyValue("email", profile.email!)}
                      className="flex w-full items-center gap-2 rounded p-1 text-left text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
                      <span className="truncate">{profile.email}</span>
                    </button>
                  )}
                  {profile.phone && (
                    <button
                      type="button"
                      onClick={() => copyValue("phone", profile.phone!)}
                      className="flex w-full items-center gap-2 rounded p-1 text-left text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
                      <span className="truncate">{profile.phone}</span>
                    </button>
                  )}
                </div>
              )}

              {profile && profile.customFields.length > 0 && (
                <div
                  data-profile-custom-fields="true"
                  className="space-y-2 border-t border-[var(--sl-canvas-border)] pt-4"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
                    About me
                  </p>
                  {profile.customFields.map((field) => (
                    <div key={field.label}>
                      <p className="text-[11px] text-[var(--sl-text-muted)]">{field.label}</p>
                      <p className="text-[var(--sl-text-primary)]">{field.value}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
      {editing && (
        <EditProfileModal
          workspaceId={workspaceId}
          userId={userId}
          profile={profile}
          fallbackName={fallbackName}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );

  return typeof document !== "undefined" ? createPortal(drawer, document.body) : drawer;
}
