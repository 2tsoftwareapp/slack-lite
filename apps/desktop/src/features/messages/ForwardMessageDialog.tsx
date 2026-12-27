import { Forward, Loader2, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Message } from "@/types";

interface ForwardMessageDialogProps {
  message: Message;
  sourceChannelName: string;
  onClose: () => void;
}

export function ForwardMessageDialog({
  message,
  sourceChannelName,
  onClose,
}: ForwardMessageDialogProps) {
  const { activeWorkspaceId, conversations } = useAppStore();
  const [query, setQuery] = useState("");
  const [targetId, setTargetId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  useDismissibleLayer(true, onClose);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations
      .filter((c) => !c.isArchived)
      .filter((c) => !q || formatConversationName(c).toLowerCase().includes(q))
      .slice(0, 20);
  }, [conversations, query]);

  const handleForward = async () => {
    if (!activeWorkspaceId || !targetId || sending) return;
    setSending(true);
    try {
      const author = message.userName || message.userId || "Someone";
      const quoted = message.text
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n");
      const header = note.trim() ? `${note.trim()}\n` : "";
      const payload = `${header}_Forwarded from #${sourceChannelName} (${author}):_\n${quoted}`;
      await tauriApi.sendMessage(activeWorkspaceId, targetId, payload);
      onClose();
    } catch {
      setSending(false);
    }
  };

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--sl-text-primary)]">
            <Forward className="h-4 w-4 text-[var(--sl-link)]" />
            Forward message
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 flex items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search channel or person..."
            className="w-full bg-transparent text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
          />
        </div>

        <div className="mb-3 max-h-40 space-y-0.5 overflow-y-auto rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-1">
          {filtered.map((ch) => {
            const selected = ch.id === targetId;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setTargetId(ch.id)}
                className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs ${
                  selected
                    ? "bg-[var(--sl-accent)] font-semibold text-[var(--sl-accent-fg)]"
                    : "text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
                }`}
              >
                <span className="truncate">
                  {ch.conversationType === "im" ? "" : "# "}
                  {formatConversationName(ch)}
                </span>
              </button>
            );
          })}
        </div>

        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a message (optional)..."
          className="mb-3 w-full resize-none rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
        />

        <div className="mb-3 max-h-24 overflow-y-auto rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-2 text-xs text-[var(--sl-text-secondary)]">
          <p className="mb-0.5 font-semibold text-[var(--sl-text-primary)]">
            {message.userName || "Unknown"} · #{sourceChannelName}
          </p>
          <p className="line-clamp-3 whitespace-pre-wrap">{message.text}</p>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1.5 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!targetId || sending}
            onClick={() => void handleForward()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-40"
          >
            {sending && <Loader2 className="h-3 w-3 animate-spin" />}
            Forward
          </button>
        </div>
      </div>
    </div>
  );
}
