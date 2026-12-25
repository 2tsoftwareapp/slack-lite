import { useState, type FormEvent } from "react";
import { Loader2, Send, X } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackTs, initialsFrom } from "@/components/ui";

export function ThreadPanel() {
  const {
    activeThreadTs,
    threadMessages,
    loadingThread,
    sendingMessage,
    closeThread,
    sendMessage,
  } = useAppStore();

  const [reply, setReply] = useState("");

  if (!activeThreadTs) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reply.trim() || sendingMessage) return;
    const ok = await sendMessage(reply, activeThreadTs);
    if (ok) setReply("");
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#252B34] bg-[#16191D]">
      <div className="flex items-center justify-between border-b border-[#252B34] px-4 py-3">
        <h2 className="text-xs font-semibold text-[#ECEEF0]">Thread</h2>
        <button
          type="button"
          onClick={closeThread}
          className="rounded p-1 text-[#8A939E] hover:bg-[#22272F] hover:text-[#ECEEF0]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {loadingThread ? (
          <div className="flex items-center gap-2 py-6 text-xs text-[#8A939E]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading thread...
          </div>
        ) : (
          threadMessages.map((msg) => {
            const name = msg.userName || msg.userId || "Unknown";
            return (
              <div key={msg.ts} className="flex items-start gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#2A313C] text-[10px] font-semibold text-[#CFD5DD]">
                  {initialsFrom(name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className="truncate text-xs font-medium text-[#ECEEF0]">{name}</span>
                    <span className="font-mono text-[10px] text-[#78818E]">
                      {formatSlackTs(msg.ts)}
                    </span>
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-[#CFD5DD]">
                    {msg.text}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="border-t border-[#252B34] p-3">
        <div className="flex items-center gap-1.5 rounded-md border border-[#2D343E] bg-[#111315] px-2.5 py-1.5">
          <input
            type="text"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Reply in thread..."
            className="flex-1 bg-transparent text-xs text-[#ECEEF0] placeholder-[#6E7784] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!reply.trim() || sendingMessage}
            className="rounded bg-[#2E9E72] p-1.5 text-[#0D1411] hover:bg-[#38B584] disabled:opacity-40"
          >
            <Send className="h-3 w-3" />
          </button>
        </div>
      </form>
    </aside>
  );
}
