import { BarChart3 } from "lucide-react";
import { findSlashCommand, parseSlashCommand } from "@/lib/slashCommands";

interface ComposerSlashHintProps {
  draft: string;
  onOpenPoll: () => void;
}

/** Inline usage hint bar displayed when typing a recognized slash command in the composer. */
export function ComposerSlashHint({ draft, onOpenPoll }: ComposerSlashHintProps) {
  const parsed = parseSlashCommand(draft);
  if (!parsed) return null;
  const spec = findSlashCommand(parsed.command);
  if (!spec) return null;

  const argHint = spec.usage.slice(spec.command.length).trim();

  return (
    <div
      data-slash-hint-bar="true"
      className="flex items-center justify-between gap-2 border-b border-[var(--sl-composer-border)] bg-[var(--sl-canvas-surface)]/70 px-3 py-1.5 text-[11px]"
    >
      <div className="flex min-w-0 items-center gap-2 truncate">
        <span className="shrink-0 rounded bg-[var(--sl-link)]/15 px-1.5 py-0.5 font-mono font-semibold text-[var(--sl-link)]">
          {spec.command}
        </span>
        {argHint && (
          <span className="truncate font-mono text-[var(--sl-text-secondary)]">{argHint}</span>
        )}
        <span className="hidden truncate text-[var(--sl-text-muted)] sm:inline">
          · {spec.description}
        </span>
      </div>
      {spec.command === "/poll" && (
        <button
          type="button"
          data-slash-open-poll-builder="true"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onOpenPoll}
          className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--sl-canvas-bg)] px-2 py-0.5 font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <BarChart3 className="h-3 w-3" />
          Open Poll Builder
        </button>
      )}
    </div>
  );
}
