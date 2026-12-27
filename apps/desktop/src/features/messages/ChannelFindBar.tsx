import { useEffect, useRef } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { useKeyBindings, useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";

interface ChannelFindBarProps {
  channelLabel: string;
  query: string;
  matchIndex: number;
  totalMatches: number;
  focusNonce: number;
  onQueryChange: (query: string) => void;
  onStep: (delta: 1 | -1) => void;
  onPromoteGlobal: () => void;
  onClose: () => void;
}

/** Floating Slack-style in-channel Find bar (Cmd/Ctrl+F) with match counter & Next/Prev jump. */
export function ChannelFindBar({
  channelLabel,
  query,
  matchIndex,
  totalMatches,
  focusNonce,
  onQueryChange,
  onStep,
  onPromoteGlobal,
  onClose,
}: ChannelFindBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [focusNonce]);

  useKeyBindings(
    [
      {
        key: KEYS.ENTER,
        shift: false,
        allowInInput: true,
        handler: () => onStep(1),
      },
      {
        key: KEYS.ENTER,
        shift: true,
        allowInInput: true,
        handler: () => onStep(-1),
      },
    ],
    { enabled: true, targetRef: inputRef },
  );

  // Close from anywhere (input, Prev/Next buttons, or timeline) on Escape.
  useKeyListener(
    { key: KEYS.ESCAPE, allowInInput: true, handler: onClose },
    { enabled: true },
  );

  const hasQuery = query.trim().length > 0;
  const counterText = !hasQuery
    ? ""
    : totalMatches === 0
      ? "0 / 0"
      : `${matchIndex + 1} / ${totalMatches}`;

  return (
    <div
      data-channel-find-bar="true"
      className="absolute top-2 right-4 z-30 flex items-center gap-1.5 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 shadow-xl"
    >
      <Search className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
      <input
        ref={inputRef}
        data-channel-find-input="true"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder={`Find in ${channelLabel}...`}
        className="w-48 bg-transparent text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
      />

      {hasQuery && (
        <span
          data-channel-find-count="true"
          className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--sl-text-muted)]"
        >
          {counterText}
        </span>
      )}

      <span className="h-3.5 w-px bg-[var(--sl-canvas-border)]" aria-hidden="true" />

      <button
        type="button"
        data-channel-find-prev="true"
        disabled={totalMatches === 0}
        onClick={() => onStep(-1)}
        title="Previous match (Shift+Enter)"
        className="rounded p-1 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-35"
      >
        <ChevronUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        data-channel-find-next="true"
        disabled={totalMatches === 0}
        onClick={() => onStep(1)}
        title="Next match (Enter)"
        className="rounded p-1 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-35"
      >
        <ChevronDown className="h-3.5 w-3.5" />
      </button>

      {hasQuery && (
        <button
          type="button"
          data-channel-find-global="true"
          onClick={onPromoteGlobal}
          title="Search full channel & >90d archive"
          className="rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
        >
          Full search
        </button>
      )}

      <button
        type="button"
        data-channel-find-close="true"
        onClick={onClose}
        title="Close (Esc)"
        className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
