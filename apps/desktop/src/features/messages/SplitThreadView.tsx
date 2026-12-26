import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { formatSlackTs, initialsFrom } from "@/components/ui";
import { tauriApi } from "@/services/tauri";
import type { Message } from "@/types";
import { MessageAttachments } from "./MessageAttachments";
import { MessageComposer } from "./MessageComposer";
import { SlackMessageText } from "./SlackMessageText";

interface SplitThreadViewProps {
  workspaceId: string;
  channelId: string;
  channelLabel: string;
  rootMessage: Message;
  onBack: () => void;
}

interface ThreadState {
  messages: Message[];
  loading: boolean;
  sending: boolean;
  alsoSend: boolean;
  error: string | null;
}

/** Inline thread viewer & reply composer inside SplitChannelPane. */
export function SplitThreadView({
  workspaceId,
  channelId,
  channelLabel,
  rootMessage,
  onBack,
}: SplitThreadViewProps) {
  const [state, setState] = useState<ThreadState>({
    messages: [rootMessage],
    loading: true,
    sending: false,
    alsoSend: false,
    error: null,
  });
  const listRef = useRef<HTMLDivElement>(null);
  const threadTs = rootMessage.threadTs || rootMessage.ts;

  useEffect(() => {
    let cancelled = false;
    setState({ messages: [rootMessage], loading: true, sending: false, alsoSend: false, error: null });
    void tauriApi
      .getThread(workspaceId, channelId, threadTs)
      .then((page) => {
        if (cancelled) return;
        const list = page.messages;
        setState((s) => ({ ...s, messages: list.length > 0 ? list : [rootMessage], loading: false }));
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : "Could not load thread replies";
        setState((s) => ({ ...s, loading: false, error: msg }));
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId, channelId, threadTs, rootMessage]);

  const handleSendReply = async (text: string): Promise<boolean> => {
    const broadcast = state.alsoSend;
    setState((s) => ({ ...s, sending: true, error: null }));
    try {
      const created = await tauriApi.sendMessage(workspaceId, channelId, text, threadTs, broadcast);
      setState((s) => ({
        ...s,
        sending: false,
        alsoSend: false,
        messages: [...s.messages, created],
      }));
      requestAnimationFrame(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
      });
      return true;
    } catch (err) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to send reply";
      setState((s) => ({ ...s, sending: false, error: msg }));
      return false;
    }
  };

  return (
    <div data-split-thread="true" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3.5 py-2 text-xs">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {channelLabel}
        </button>
        <span className="ml-auto text-[11px] text-[var(--sl-text-muted)]">
          {(() => {
            const count = Math.max(0, state.messages.length - 1);
            return `Thread · ${count} ${count === 1 ? "reply" : "replies"}`;
          })()}
        </span>
      </div>

      <div ref={listRef} className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
        {state.loading && (
          <div className="flex items-center gap-1.5 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading replies...
          </div>
        )}
        {state.error && <p className="text-xs text-[var(--sl-danger-text)]">{state.error}</p>}
        {state.messages.map((msg, idx) => {
          const author = msg.userName || msg.userId || "Unknown";
          return (
            <div
              key={msg.ts}
              className={idx === 0 ? "border-b border-[var(--sl-canvas-border)] pb-2.5" : undefined}
            >
              <div className="flex items-start gap-2 text-xs">
                {msg.avatarUrl ? (
                  <img src={msg.avatarUrl} alt={author} className="mt-0.5 h-6 w-6 shrink-0 rounded object-cover" />
                ) : (
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[var(--sl-badge-bg)] text-[10px] font-bold text-[var(--sl-text-primary)]">
                    {initialsFrom(author)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-bold text-[var(--sl-text-primary)]">{author}</span>
                    <span className="font-mono text-[10px] text-[var(--sl-text-muted)]">
                      {formatSlackTs(msg.ts)}
                    </span>
                  </div>
                  <SlackMessageText
                    text={msg.text}
                    hasAttachments={msg.files.length > 0 || msg.attachments.length > 0}
                  />
                  <MessageAttachments
                    workspaceId={workspaceId}
                    files={msg.files}
                    attachments={msg.attachments}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <MessageComposer
        workspaceId={workspaceId}
        channelId={channelId}
        placeholder="Reply in thread..."
        sending={state.sending}
        onSend={handleSendReply}
      />
      <label className="flex cursor-pointer items-center gap-1.5 px-3 pb-2 text-[11px] text-[var(--sl-text-secondary)] select-none">
        <input
          type="checkbox"
          checked={state.alsoSend}
          onChange={(e) => setState((s) => ({ ...s, alsoSend: e.target.checked }))}
          className="h-3 w-3 rounded border-[var(--sl-canvas-border)] accent-[var(--sl-link)]"
        />
        <span>Also send to {channelLabel}</span>
      </label>
    </div>
  );
}
