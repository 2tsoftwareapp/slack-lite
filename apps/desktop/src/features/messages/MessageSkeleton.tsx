import { Loader2 } from "lucide-react";

interface MessageSkeletonProps {
  channelName: string;
}

const SKELETON_ROWS = [
  { nameW: "w-24", line1W: "w-3/4", line2W: "w-1/2" },
  { nameW: "w-32", line1W: "w-5/6", line2W: "w-2/3" },
  { nameW: "w-20", line1W: "w-2/3", line2W: "w-1/3" },
  { nameW: "w-28", line1W: "w-4/5", line2W: "w-1/2" },
  { nameW: "w-24", line1W: "w-3/5", line2W: "w-2/5" },
];

export function MessageSkeleton({ channelName }: MessageSkeletonProps) {
  return (
    <div className="space-y-4 px-5 py-4" aria-busy="true" aria-label={`Loading ${channelName}`}>
      <div className="flex items-center gap-2 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--sl-link)]" />
        <span>Loading {channelName}...</span>
      </div>

      <div className="space-y-5">
        {SKELETON_ROWS.map((row, idx) => (
          <div key={idx} className="flex animate-pulse items-start gap-3">
            <div className="h-9 w-9 shrink-0 rounded-md bg-[var(--sl-badge-bg)]" />
            <div className="flex-1 space-y-2 pt-0.5">
              <div className="flex items-center gap-2">
                <div className={`h-3 rounded bg-[var(--sl-badge-bg)] ${row.nameW}`} />
                <div className="h-2.5 w-10 rounded bg-[var(--sl-badge-bg)] opacity-60" />
              </div>
              <div className={`h-3 rounded bg-[var(--sl-badge-bg)] opacity-80 ${row.line1W}`} />
              <div className={`h-3 rounded bg-[var(--sl-badge-bg)] opacity-55 ${row.line2W}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
