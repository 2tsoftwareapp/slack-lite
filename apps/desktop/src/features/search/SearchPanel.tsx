import { useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, Search, X } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import { SlackMessageText } from "@/features/messages/SlackMessageText";

export function SearchPanel() {
  const {
    searchOpen,
    searchQuery,
    searchResults,
    searchReq,
    searching,
    setSearchOpen,
    runSearch,
    selectChannel,
  } = useAppStore();
  const [input, setInput] = useState(searchQuery);

  if (!searchOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(input);
  };

  return (
    <aside className="flex h-full w-96 shrink-0 flex-col border-l border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]">
      <div className="flex h-12 items-center justify-between border-b border-[var(--sl-canvas-border)] px-4">
        <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Search messages</h2>
        <button
          type="button"
          onClick={() => setSearchOpen(false)}
          className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="border-b border-[var(--sl-canvas-border)] p-3">
        <div className="flex items-center gap-2 rounded-lg border border-[var(--sl-composer-border)] bg-[var(--sl-composer-bg)] px-3 py-2 focus-within:border-[var(--sl-composer-focus-border)]">
          <Search className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          <input
            type="text"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search live Slack & local >90d archive..."
            className="flex-1 bg-transparent text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
          />
        </div>
      </form>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {searching ? (
          <div className="flex items-center gap-2 py-6 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Searching...
          </div>
        ) : searchReq.status === "error" && searchReq.error ? (
          <div className="flex items-start gap-2 rounded-lg border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] p-3 text-xs text-[var(--sl-danger-text)]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{searchReq.error.message}</span>
          </div>
        ) : searchResults.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--sl-text-muted)]">
            {searchQuery ? "No matching messages." : "Enter a keyword and press Enter."}
          </p>
        ) : (
          searchResults.map((msg) => (
            <button
              key={`${msg.channelId}-${msg.ts}`}
              type="button"
              onClick={() => {
                if (msg.channelId && msg.channelId !== "unknown") {
                  void selectChannel(msg.channelId, false);
                }
              }}
              className="block w-full rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3 text-left text-xs transition-colors hover:border-[var(--sl-link)]"
            >
              <div className="mb-1 flex items-center justify-between text-[11px] text-[var(--sl-text-muted)]">
                <span className="font-semibold text-[var(--sl-text-primary)]">
                  {msg.userName || msg.userId || "Unknown"}
                </span>
                <span className="font-mono text-[10px]">
                  {formatSlackDate(msg.ts)} {formatSlackTs(msg.ts)}
                </span>
              </div>
              <div className="line-clamp-4">
                <SlackMessageText text={msg.text} />
              </div>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
