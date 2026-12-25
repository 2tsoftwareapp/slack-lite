import { CheckCircle2, Loader2 } from "lucide-react";
import type { BrowserProfile } from "@/types";

interface ProfileSelectorProps {
  profiles: BrowserProfile[];
  selectedProfileDir: string | null;
  loading: boolean;
  onSelect: (profileDir: string) => void;
}

export function ProfileSelector({
  profiles,
  selectedProfileDir,
  loading,
  onSelect,
}: ProfileSelectorProps) {
  return (
    <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5">
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
          2. Choose browser profile
        </h2>
        <p className="text-xs text-[var(--sl-text-muted)]">
          Read-only SQLite cookie count — no decryption occurs until you confirm import
        </p>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-[var(--sl-text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Inspecting browser profiles...
        </div>
      ) : profiles.length === 0 ? (
        <p className="text-xs text-[var(--sl-text-muted)]">No profiles found for this browser.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {profiles.map((profile) => {
            const selected = profile.dir === selectedProfileDir;
            const hasSlack = (profile.slackCookieCount ?? 0) > 0;
            return (
              <button
                key={profile.dir}
                type="button"
                onClick={() => onSelect(profile.dir)}
                className="flex items-center justify-between rounded-md border px-3.5 py-2.5 text-left transition-colors"
                style={{
                  borderColor: selected ? "var(--sl-accent)" : "var(--sl-canvas-border)",
                  backgroundColor: selected
                    ? "color-mix(in srgb, var(--sl-accent) 14%, var(--sl-canvas-bg))"
                    : "var(--sl-canvas-bg)",
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--sl-text-primary)]">
                      {profile.displayName}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--sl-text-muted)]">
                      ({profile.dir})
                    </span>
                    {profile.isLastUsed && (
                      <span className="rounded bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--sl-badge-text)]">
                        last used
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--sl-text-muted)]">
                    {profile.profilePath}
                  </p>
                </div>

                <div className="ml-3 shrink-0">
                  {hasSlack ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sl-presence-online)]/40 bg-[var(--sl-presence-online)]/15 px-2.5 py-0.5 text-[11px] font-medium text-[var(--sl-presence-online)]">
                      <CheckCircle2 className="h-3 w-3" />
                      {profile.slackCookieCount} Slack cookies
                    </span>
                  ) : (
                    <span className="rounded-full border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2.5 py-0.5 text-[11px] text-[var(--sl-text-muted)]">
                      {profile.hasCookiesDb ? "No Slack cookies" : "No cookie DB"}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
