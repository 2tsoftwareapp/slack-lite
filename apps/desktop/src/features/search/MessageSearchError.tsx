import { AlertTriangle } from "lucide-react";
import type { AsyncState } from "@/lib/asyncState";

interface MessageSearchErrorProps {
  local: AsyncState;
  live: AsyncState;
  retryDisabled: boolean;
  onRetry: () => void;
}

export function MessageSearchError({
  local,
  live,
  retryDisabled,
  onRetry,
}: MessageSearchErrorProps) {
  if (local.status !== "error" && live.status !== "error") return null;

  return (
    <div className="flex items-center gap-2 border-b border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-6 py-2.5 text-xs text-[var(--sl-danger-text)]">
      <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <div role="alert" className="min-w-0 flex-1">
        {local.status === "error" && (
          <p>Local message search failed.{local.error && ` ${local.error.message}`}</p>
        )}
        {live.status === "error" && (
          <p>Official Slack search failed.{live.error && ` ${live.error.message}`}</p>
        )}
      </div>
      <button
        type="button"
        disabled={retryDisabled}
        onClick={onRetry}
        className="shrink-0 rounded px-2 py-1 font-semibold underline hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
      >
        Retry
      </button>
    </div>
  );
}
