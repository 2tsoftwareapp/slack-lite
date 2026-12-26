import { Loader2 } from "lucide-react";
import type { SessionStatus } from "@/types";

/** Skeleton placeholder while initial workspace conversations load. */
export function SidebarLoadingSkeleton() {
  return (
    <div className="space-y-2 px-2 py-3">
      <div className="flex items-center gap-2 text-xs text-[var(--sl-sidebar-text-muted)]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Loading channels &amp; DMs...
      </div>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="h-6 animate-pulse rounded-md bg-white/10"
          style={{ width: `${65 + ((i * 13) % 30)}%` }}
        />
      ))}
    </div>
  );
}

interface SidebarExpiredBannerProps {
  sessionStatus: SessionStatus;
  refreshingSession: boolean;
  onRefresh: () => void;
  onOpenBrowser: () => void;
}

/** Footer banner prompting session auto-refresh or browser sign-in when expired. */
export function SidebarExpiredBanner({
  sessionStatus,
  refreshingSession,
  onRefresh,
  onOpenBrowser,
}: SidebarExpiredBannerProps) {
  return (
    <div className="space-y-1.5 border-t border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3.5 py-2.5 text-[11px]">
      <p className="font-semibold text-[var(--sl-danger-text)]">
        Session expired{sessionStatus.errorCode ? ` (${sessionStatus.errorCode})` : ""}
      </p>
      <div className="flex flex-wrap items-center gap-3 pt-0.5">
        <button
          type="button"
          disabled={refreshingSession}
          onClick={onRefresh}
          className="font-semibold text-[var(--sl-presence-online)] underline underline-offset-2 disabled:opacity-50"
        >
          {refreshingSession ? "Refreshing..." : "Auto-refresh auth"}
        </button>
        <button
          type="button"
          onClick={onOpenBrowser}
          className="font-semibold text-[var(--sl-link)] underline underline-offset-2"
        >
          Open in browser
        </button>
      </div>
    </div>
  );
}
