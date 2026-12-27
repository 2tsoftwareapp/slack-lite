import { useRef, useState } from "react";
import { Download, Info, Link2, MoreVertical, Rows3 } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import type { MessageDensity } from "@/stores/slices/types";

interface ChannelMoreMenuProps {
  isIm: boolean;
  detailsOpen: boolean;
  messageDensity: MessageDensity;
  copiedLink: boolean;
  onToggleDensity: () => void;
  onCopyLink: () => void;
  onToggleDetails: () => void;
  onExportArchive: () => void;
  onLeave: () => void;
}

export function ChannelMoreMenu({
  isIm,
  detailsOpen,
  messageDensity,
  copiedLink,
  onToggleDensity,
  onCopyLink,
  onToggleDetails,
  onExportArchive,
  onLeave,
}: ChannelMoreMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useDismissibleLayer(open, () => setOpen(false), containerRef);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        data-channel-more-btn="true"
        title="More conversation actions"
        onClick={() => setOpen((v) => !v)}
        className="rounded-md p-1.5 text-[var(--sl-text-muted)] transition-colors hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <div className="absolute top-9 right-0 z-40 w-52 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1 text-xs text-[var(--sl-text-primary)] shadow-xl">
          <button
            type="button"
            onClick={() => {
              onToggleDensity();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
          >
            <Rows3 className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
            Switch to {messageDensity === "compact" ? "Cozy" : "Compact"} view
          </button>
          <button
            type="button"
            onClick={() => {
              onCopyLink();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
          >
            <Link2 className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
            {copiedLink ? "Copied link!" : "Copy conversation link"}
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleDetails();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
          >
            <Info className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
            {detailsOpen ? "Hide details" : "Conversation details"}
          </button>
          <button
            type="button"
            data-channel-export-btn="true"
            onClick={() => {
              onExportArchive();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--sl-canvas-hover)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
            Export local archive…
          </button>
          <div className="my-1 h-px bg-[var(--sl-canvas-border)]" />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onLeave();
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[var(--sl-danger-text)] hover:bg-[var(--sl-danger-bg)]"
          >
            {isIm ? "Close conversation" : "Leave channel"}
          </button>
        </div>
      )}
    </div>
  );
}
