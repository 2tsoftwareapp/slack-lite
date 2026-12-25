import { AlertTriangle, Loader2, MessageSquare } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate } from "@/components/ui";
import { MessageHeader } from "./MessageHeader";
import { MessageItem } from "./MessageItem";
import { MessageComposer } from "./MessageComposer";

export function MessagePane() {
  const {
    conversations,
    activeChannelId,
    messages,
    messagesHasMore,
    messagesFromCache,
    loadingMessages,
    sendingMessage,
    messageError,
    selectChannel,
    loadMoreMessages,
    sendMessage,
    deleteMessage,
    addReaction,
    openThread,
    setSearchOpen,
    setActivePanel,
  } = useAppStore();

  const channel = conversations.find((c) => c.id === activeChannelId) ?? null;

  if (!channel) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center bg-[#1B1F24] px-6 text-center">
        <MessageSquare className="mb-3 h-8 w-8 text-[#596270]" />
        <p className="text-sm font-medium text-[#CFD5DD]">Select a channel or direct message</p>
        <p className="mt-1 text-xs text-[#858E9A]">
          Messages are cached locally in SQLite and refreshed on demand.
        </p>
      </main>
    );
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[#1B1F24]">
      <MessageHeader
        channel={channel}
        fromCache={messagesFromCache}
        loading={loadingMessages}
        onOpenSearch={() => setSearchOpen(true)}
        onSync={() => void selectChannel(channel.id, true)}
      />

      {messageError && (
        <div className="flex items-center justify-between border-b border-[#5B2E32] bg-[#28181A] px-5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-[#FCA5A5]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {messageError.message}
              {messageError.hint ? ` — ${messageError.hint}` : ""}
            </span>
          </div>
          {messageError.code === "session_expired" && (
            <button
              type="button"
              onClick={() => setActivePanel("import")}
              className="shrink-0 rounded bg-[#2E9E72] px-2.5 py-1 font-medium text-[#0D1411]"
            >
              Re-import
            </button>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {messagesHasMore && (
          <div className="mb-4 flex justify-center">
            <button
              type="button"
              onClick={() => void loadMoreMessages()}
              disabled={loadingMessages}
              className="rounded-md border border-[#2D333D] bg-[#16191D] px-3 py-1.5 text-xs text-[#B8C0CA] hover:bg-[#232831] disabled:opacity-50"
            >
              {loadingMessages ? "Loading older messages..." : "Load older messages"}
            </button>
          </div>
        )}

        {loadingMessages && messages.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-[#8A939E]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading message history...
          </div>
        ) : messages.length === 0 ? (
          <div className="py-16 text-center text-xs text-[#8A939E]">
            No messages returned for this channel yet. Click <strong>Sync</strong> to fetch from
            Slack.
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg, idx) => {
              const prevDate = idx > 0 ? formatSlackDate(messages[idx - 1].ts) : null;
              const currDate = formatSlackDate(msg.ts);
              const dateDivider = currDate && currDate !== prevDate ? currDate : null;

              return (
                <MessageItem
                  key={msg.ts}
                  message={msg}
                  dateDivider={dateDivider}
                  onAddReaction={(ts, name) => void addReaction(ts, name)}
                  onOpenThread={(ts) => void openThread(ts)}
                  onDelete={(ts) => void deleteMessage(ts)}
                />
              );
            })}
          </div>
        )}
      </div>

      <MessageComposer
        channelName={channel.name}
        sending={sendingMessage}
        onSend={(text) => sendMessage(text)}
      />
    </main>
  );
}
