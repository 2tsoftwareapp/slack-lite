import { CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/components/ui";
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
    <section className="rounded-lg border border-[#262C34] bg-[#191D22] p-5">
      <div className="mb-3">
        <h2 className="text-sm font-medium text-[#ECEEF0]">2. Choose browser profile</h2>
        <p className="text-xs text-[#8A939E]">
          Read-only SQLite cookie count — no decryption occurs until you confirm import
        </p>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-[#8A939E]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Inspecting browser profiles...
        </div>
      ) : profiles.length === 0 ? (
        <p className="text-xs text-[#8A939E]">No profiles found for this browser.</p>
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
                className={cn(
                  "flex items-center justify-between rounded-md border px-3.5 py-2.5 text-left transition-colors",
                  selected
                    ? "border-[#34D399]/60 bg-[#1E2B27]"
                    : "border-[#2A3039] bg-[#14171A] hover:border-[#3A424E]",
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-[#ECEEF0]">
                      {profile.displayName}
                    </span>
                    <span className="font-mono text-[11px] text-[#7B8490]">({profile.dir})</span>
                    {profile.isLastUsed && (
                      <span className="rounded bg-[#262C34] px-1.5 py-0.5 text-[10px] font-medium text-[#B8C0CA]">
                        last used
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[#7B8490]">
                    {profile.profilePath}
                  </p>
                </div>

                <div className="ml-3 shrink-0">
                  {hasSlack ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#34D399]/30 bg-[#162C24] px-2.5 py-0.5 text-[11px] font-medium text-[#6EE7B7]">
                      <CheckCircle2 className="h-3 w-3" />
                      {profile.slackCookieCount} Slack cookies
                    </span>
                  ) : (
                    <span className="rounded-full border border-[#2C323B] bg-[#1D2127] px-2.5 py-0.5 text-[11px] text-[#8A939E]">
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
