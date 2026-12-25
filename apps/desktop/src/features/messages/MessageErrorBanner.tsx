import { AlertTriangle } from "lucide-react";
import type { CommandError } from "@/types";

interface MessageErrorBannerProps {
  error: CommandError;
  onReimport: () => void;
  onRetry?: () => void;
}

export function MessageErrorBanner({ error, onReimport, onRetry }: MessageErrorBannerProps) {
  const isAuthError = error.code === "session_expired" || error.code === "dbsc_cookie_invalid";

  return (
    <div className="flex items-center justify-between border-b border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-5 py-2.5 text-xs">
      <div className="flex items-center gap-2 text-[var(--sl-danger-text)]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>
          {error.message}
          {error.hint ? ` — ${error.hint}` : ""}
        </span>
      </div>
      {isAuthError ? (
        <button
          type="button"
          onClick={onReimport}
          className="shrink-0 rounded bg-[var(--sl-accent)] px-2.5 py-1 font-semibold text-[var(--sl-accent-fg)]"
        >
          Re-import / Sign in
        </button>
      ) : (
        onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 rounded border border-[var(--sl-danger-border)] px-2.5 py-1 font-semibold text-[var(--sl-danger-text)] hover:bg-[var(--sl-canvas-hover)]"
          >
            Retry
          </button>
        )
      )}
    </div>
  );
}
