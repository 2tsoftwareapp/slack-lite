import { ArrowLeft, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ThreadBroadcastCheckbox } from "@/features/threads/ThreadBroadcastCheckbox";
import { useThreadComposerDraft } from "@/features/threads/useThreadComposerDraft";
import { tauriApi } from "@/services/tauri";
import type { Message } from "@/types";
import { MessageComposer } from "./MessageComposer";
import { MessageItem } from "./MessageItem";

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
  const draft = useThreadComposerDraft(workspaceId, channelId, threadTs);

  useEffect(() => {
    let cancelled = false;
    setState({
      messages: [rootMessage],
      loading: true,
      sending: false,
      alsoSend: false,
      error: null,
    });
    void tauriApi
      .getThread(workspaceId, channelId, threadTs)
      .then((page) => {
        if (cancelled) return;
        const list = page.messages;
        setState((s) => ({
          ...s,
          messages: list.length > 0 ? list : [rootMessage],
          loading: false,
        }));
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
        {state.messages.map((msg, idx) => (
          <div
            key={msg.ts}
            className={idx === 0 ? "border-b border-[var(--sl-canvas-border)] pb-2" : undefined}
          >
            <MessageItem
              message={msg}
              compact={false}
              inThread
              isOwn={false}
              ownUserId={null}
              onAddReaction={(ts, name) =>
                void tauriApi.addReaction(workspaceId, channelId, ts, name)
              }
            />
          </div>
        ))}
      </div>

      <MessageComposer
        {...draft}
        threadTs={threadTs}
        workspaceId={workspaceId}
        channelId={channelId}
        compact
        placeholder="Reply to thread..."
        sending={state.sending}
        footerPrefix={
          <ThreadBroadcastCheckbox
            checked={state.alsoSend}
            channelName={channelLabel.replace(/^#/, "")}
            onChange={(checked) => setState((s) => ({ ...s, alsoSend: checked }))}
          />
        }
        onSend={handleSendReply}
      />
    </div>
  );
}
