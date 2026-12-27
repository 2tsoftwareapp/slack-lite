import { FileEdit, Plus, RefreshCw } from "lucide-react";

interface CanvasEmptyStateProps {
  channelLabel: string;
  isFetching: boolean;
  onCreate: () => void;
  onRefresh: () => void;
}

/** Empty state shown when a conversation has no Slack or local canvas yet. */
export function CanvasEmptyState({
  channelLabel,
  isFetching,
  onCreate,
  onRefresh,
}: CanvasEmptyStateProps) {
  return (
    <div
      data-canvas-empty="true"
      className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]">
        <FileEdit className="h-6 w-6 text-[var(--sl-text-muted)]" />
      </div>
      <div>
        <p className="text-sm font-semibold text-[var(--sl-text-primary)]">
          No canvas in {channelLabel} yet
        </p>
        <p className="mt-1 max-w-sm text-xs text-[var(--sl-text-muted)]">
          Create a shared Markdown canvas for specs, runbooks, and interactive checklists.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-canvas-create-btn="true"
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
        >
          <Plus className="h-3.5 w-3.5" />
          Create canvas
        </button>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>
    </div>
  );
}
