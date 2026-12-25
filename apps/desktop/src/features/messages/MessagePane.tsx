import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Database,
  Hash,
  Loader2,
  Lock,
  MessageSquare,
  MessageSquareText,
  RefreshCw,
  Search,
  Send,
  SmilePlus,
  Trash2,
} from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { cn, formatSlackDate, formatSlackTs, initialsFrom } from "@/components/ui";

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

  const [draft, setDraft] = useState("");

  const channel = conversations.find((c) => c.id === activeChannelId) ?? null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sendingMessage) return;
    const ok = await sendMessage(draft);
    if (ok) {
      setDraft("");
    }
  };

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

  const ChannelIcon =
    channel.conversationType === "private_channel"
      ? Lock
      : channel.conversationType === "im"
        ? MessageSquare
        : Hash;

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[#1B1F24]">
      {/* Channel header */}
      <header className="flex items-center justify-between border-b border-[#252B34] px-5 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ChannelIcon className="h-4 w-4 shrink-0 text-[#8A939E]" />
            <h1 className="truncate text-sm font-semibold text-[#ECEEF0]">{channel.name}</h1>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px]",
                messagesFromCache
                  ? "bg-[#222831] text-[#9BA3AE]"
                  : "bg-[#172B23] text-[#6EE7B7]",
              )}
            >
              <Database className="h-2.5 w-2.5" />
              {messagesFromCache ? "cached" : "synced"}
            </span>
          </div>
          {channel.topic && (
            <p className="mt-0.5 truncate text-xs text-[#8A939E]">{channel.topic}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="Search messages"
            onClick={() => setSearchOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2B313A] bg-[#16191D] px-2.5 py-1.5 text-xs text-[#B8C0CA] hover:bg-[#232931]"
          >
            <Search className="h-3.5 w-3.5" />
            Search
          </button>
          <button
            type="button"
            title="Fetch latest messages from Slack"
            onClick={() => void selectChannel(channel.id, true)}
            disabled={loadingMessages}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2B313A] bg-[#16191D] px-2.5 py-1.5 text-xs text-[#B8C0CA] hover:bg-[#232931] disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loadingMessages && "animate-spin")} />
            Sync
          </button>
        </div>
      </header>

      {/* Error banner */}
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

      {/* Timeline */}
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
              const showDivider = currDate && currDate !== prevDate;
              const displayName = msg.userName || msg.userId || "Unknown";

              return (
                <div key={msg.ts}>
                  {showDivider && (
                    <div className="my-4 flex items-center gap-3">
                      <div className="h-px flex-1 bg-[#262C35]" />
                      <span className="font-mono text-[10px] text-[#7D8694]">{currDate}</span>
                      <div className="h-px flex-1 bg-[#262C35]" />
                    </div>
                  )}

                  <article className="group flex items-start gap-3 rounded-md px-2 py-1.5 hover:bg-[#21262D]">
                    {msg.avatarUrl ? (
                      <img
                        src={msg.avatarUrl}
                        alt={displayName}
                        className="mt-0.5 h-8 w-8 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#2A313C] text-[11px] font-semibold text-[#CFD5DD]">
                        {initialsFrom(displayName)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-xs font-semibold text-[#ECEEF0]">{displayName}</span>
                        <span className="font-mono text-[10px] text-[#78818E]">
                          {formatSlackTs(msg.ts)}
                        </span>
                        {msg.editedTs && (
                          <span className="text-[10px] text-[#78818E]">(edited)</span>
                        )}
                      </div>

                      <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[#D7DCE2]">
                        {msg.text || "(empty message)"}
                      </p>

                      {msg.reactions.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {msg.reactions.map((r) => (
                            <button
                              key={r.name}
                              type="button"
                              onClick={() => void addReaction(msg.ts, r.name)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#2E3540] bg-[#16191D] px-2 py-0.5 font-mono text-[11px] text-[#B8C0CA] hover:border-[#414B59]"
                            >
                              <span>:{r.name}:</span>
                              <span>{r.count}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {msg.replyCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void openThread(msg.threadTs || msg.ts)}
                          className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6EE7B7] hover:underline"
                        >
                          <MessageSquareText className="h-3 w-3" />
                          {msg.replyCount} {msg.replyCount === 1 ? "reply" : "replies"}
                        </button>
                      )}
                    </div>

                    {/* Hover actions */}
                    <div className="hidden shrink-0 items-center gap-1 rounded-md border border-[#2E3540] bg-[#16191D] p-0.5 group-hover:flex">
                      <button
                        type="button"
                        title="Add +1 reaction"
                        onClick={() => void addReaction(msg.ts, "+1")}
                        className="rounded p-1 text-[#9BA3AE] hover:bg-[#252B34] hover:text-[#ECEEF0]"
                      >
                        <SmilePlus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Open thread"
                        onClick={() => void openThread(msg.threadTs || msg.ts)}
                        className="rounded p-1 text-[#9BA3AE] hover:bg-[#252B34] hover:text-[#ECEEF0]"
                      >
                        <MessageSquareText className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete message"
                        onClick={() => void deleteMessage(msg.ts)}
                        className="rounded p-1 text-[#9BA3AE] hover:bg-[#341E21] hover:text-[#FCA5A5]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} className="border-t border-[#252B34] bg-[#181B20] px-5 py-3">
        <div className="flex items-center gap-2 rounded-lg border border-[#2D343E] bg-[#121518] px-3 py-2 focus-within:border-[#3E4856]">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message #${channel.name}`}
            className="flex-1 bg-transparent text-xs text-[#ECEEF0] placeholder-[#6E7784] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sendingMessage}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#2E9E72] px-3 py-1.5 text-xs font-semibold text-[#0D1411] hover:bg-[#38B584] disabled:opacity-40"
          >
            {sendingMessage ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Send
          </button>
        </div>
      </form>
    </main>
  );
}
