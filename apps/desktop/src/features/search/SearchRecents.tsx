import { Clock } from "lucide-react";

interface SearchRecentsProps {
  recent: string[];
  onPick: (query: string) => void;
  onClear: () => void;
}

export function SearchRecents({ recent, onPick, onClear }: SearchRecentsProps) {
  if (recent.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-[var(--sl-text-muted)]">
        Type to search messages. Use <code>from:@name</code> or <code>in:#channel</code> for Slack
        results.
      </p>
    );
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[var(--sl-text-muted)]">
        <span>Recent searches</span>
        <button type="button" onClick={onClear} className="font-normal hover:underline">
          Clear
        </button>
      </div>
      {recent.map((query) => (
        <button
          key={query}
          type="button"
          onClick={() => onPick(query)}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <Clock className="h-3 w-3 shrink-0 text-[var(--sl-text-muted)]" />
          <span className="truncate">{query}</span>
        </button>
      ))}
    </div>
  );
}
