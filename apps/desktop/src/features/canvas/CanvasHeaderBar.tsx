import {
  Check,
  Cloud,
  Copy,
  Edit3,
  Eye,
  HardDrive,
  Loader2,
  RefreshCw,
  Save,
} from "lucide-react";
import type { CanvasDocument } from "@/types";

export type CanvasMode = "view" | "edit";

interface CanvasHeaderBarProps {
  doc: CanvasDocument | null;
  mode: CanvasMode;
  savedBanner: boolean;
  copied: boolean;
  isFetching: boolean;
  isSaving: boolean;
  onCopy: () => void;
  onRefresh: () => void;
  onChangeMode: (mode: CanvasMode) => void;
  onSave: () => void;
}

function formatUpdatedAt(epochSeconds?: number): string {
  if (!epochSeconds) return "";
  return new Date(epochSeconds * 1000).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Slim Slack Canvas-style document header bar with sync status and View/Split/Edit controls. */
export function CanvasHeaderBar({
  doc,
  mode,
  savedBanner,
  copied,
  isFetching,
  isSaving,
  onCopy,
  onRefresh,
  onChangeMode,
  onSave,
}: CanvasHeaderBarProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--sl-canvas-border)] px-6 py-2">
      <div className="flex min-w-0 items-center gap-2 text-[11px] text-[var(--sl-text-muted)]">
        {doc && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[10.5px]">
            {doc.remoteSynced ? (
              <Cloud className="h-3 w-3 text-[var(--sl-presence-online)]" />
            ) : (
              <HardDrive className="h-3 w-3" />
            )}
            {doc.remoteSynced ? "Synced with Slack" : "Saved locally"}
          </span>
        )}
        {doc?.updatedAt ? (
          <span className="truncate">Updated {formatUpdatedAt(doc.updatedAt)}</span>
        ) : null}
        {savedBanner && (
          <span className="inline-flex items-center gap-1 font-medium text-[var(--sl-presence-online)]">
            <Check className="h-3 w-3" />
            Saved
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          title="Copy Markdown"
          onClick={onCopy}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] px-2 py-1 text-[11px] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
        <button
          type="button"
          title="Refresh canvas from Slack"
          disabled={isFetching}
          onClick={onRefresh}
          className="rounded-md border border-[var(--sl-canvas-border)] p-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
        </button>
        {mode === "view" ? (
          <button
            type="button"
            data-canvas-edit-btn="true"
            onClick={() => onChangeMode("edit")}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onChangeMode("view")}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] px-2 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <Eye className="h-3.5 w-3.5" />
              Done
            </button>
            <button
              type="button"
              data-canvas-save-btn="true"
              disabled={isSaving}
              onClick={onSave}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save
            </button>
          </>
        )}
      </div>
    </div>
  );
}
