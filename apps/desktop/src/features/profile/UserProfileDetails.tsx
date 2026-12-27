import { Clock, Loader2, Mail, Phone } from "lucide-react";
import type { UserProfileDetails as Profile } from "@/types";
import { formatProfileStatus, formatUserLocalTime } from "./userProfileUtils";

interface ProfileDetailsProps {
  profile: Profile | undefined;
  loading: boolean;
  copyValue: (key: string, value: string) => void;
}

export function UserProfileDetails({ profile, loading, copyValue }: ProfileDetailsProps) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 py-2 text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading profile...
      </div>
    );
  }
  const status = formatProfileStatus(profile?.statusEmoji, profile?.statusText);
  const localTime = formatUserLocalTime(profile?.tzOffset, profile?.tz);

  return (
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
  );
}
