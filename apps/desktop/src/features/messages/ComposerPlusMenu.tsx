import { BarChart3, FileCode2, Plus, Upload, X } from "lucide-react";
import { useRef } from "react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";

interface ComposerPlusMenuProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onOpenSnippet: () => void;
  onOpenPoll: () => void;
  onPickFile: () => void;
}

/** Leftmost `+` attach/create popover menu inside the message composer footer. */
export function ComposerPlusMenu({
  open,
  onToggle,
  onClose,
  onOpenSnippet,
  onOpenPoll,
  onPickFile,
}: ComposerPlusMenuProps) {
  const plusRef = useRef<HTMLDivElement>(null);
  useDismissibleLayer(open, onClose, plusRef);

  return (
    <div ref={plusRef} className="relative">
      <button
        type="button"
        title="Attach or create"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onToggle}
        className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
          open
            ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
            : "bg-[var(--sl-canvas-surface)] text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        }`}
      >
        {open ? <X className="h-3.5 w-3.5" /> : <Plus className="h-4 w-4" />}
      </button>

      {open && (
        <div className="absolute bottom-9 left-0 z-50 w-64 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1.5 text-xs shadow-2xl">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSnippet();
            }}
            className="flex w-full items-center justify-between px-3 py-2 text-left text-[var(--sl-text-primary)] hover:bg-[var(--sl-link)] hover:text-white"
          >
            <span className="inline-flex items-center gap-2.5">
              <FileCode2 className="h-4 w-4" />
              Text snippet
            </span>
            <span className="font-mono text-[10px] opacity-75">⌘⇧Enter</span>
          </button>
          <button
            type="button"
            data-open-poll-btn="true"
            onClick={() => {
              onClose();
              onOpenPoll();
            }}
            className="flex w-full items-center justify-between px-3 py-2 text-left text-[var(--sl-text-primary)] hover:bg-[var(--sl-link)] hover:text-white"
          >
            <span className="inline-flex items-center gap-2.5">
              <BarChart3 className="h-4 w-4" />
              Quick poll
            </span>
            <span className="font-mono text-[10px] opacity-75">/poll</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onPickFile();
            }}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[var(--sl-text-primary)] hover:bg-[var(--sl-link)] hover:text-white"
          >
            <Upload className="h-4 w-4" />
            Upload from your computer
          </button>
        </div>
      )}
    </div>
  );
}
