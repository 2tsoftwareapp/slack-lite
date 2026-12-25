import { Clock, Loader2, Search, X } from "lucide-react";

interface SearchInputBarProps {
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function SearchInputBar({ value, busy, onChange, onSubmit, onClose }: SearchInputBarProps) {
  return (
    <>
      <div className="flex h-12 items-center justify-between border-b border-[var(--sl-canvas-border)] px-4">
        <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Search messages</h2>
        <button
          type="button"
          title="Close (Esc)"
          onClick={onClose}
          className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="p-3 pb-2"
      >
        <div className="flex items-center gap-2 rounded-lg border border-[var(--sl-composer-border)] bg-[var(--sl-composer-bg)] px-3 py-2 focus-within:border-[var(--sl-composer-focus-border)]">
          <Search className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          <input
            type="text"
            autoFocus
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Search Slack + local archive (any accent/case)"
            className="flex-1 bg-transparent text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
          />
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--sl-text-muted)]" />
          ) : (
            value && (
              <button
                type="button"
                title="Clear"
                onClick={() => onChange("")}
                className="rounded p-0.5 text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              >
                <X className="h-3 w-3" />
              </button>
            )
          )}
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-[10px] text-[var(--sl-text-muted)]">
          <Clock className="h-2.5 w-2.5" />
          ↑↓ to navigate · Enter to open · local archive keeps history beyond 90 days
        </p>
      </form>
    </>
  );
}
