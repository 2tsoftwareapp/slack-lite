import { useState, type FormEvent } from "react";
import { Loader2, Send } from "lucide-react";

interface MessageComposerProps {
  channelName: string;
  sending: boolean;
  onSend: (text: string) => Promise<boolean>;
}

export function MessageComposer({ channelName, sending, onSend }: MessageComposerProps) {
  const [draft, setDraft] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    const ok = await onSend(draft);
    if (ok) {
      setDraft("");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="border-t border-[#252B34] bg-[#181B20] px-5 py-3">
      <div className="flex items-center gap-2 rounded-lg border border-[#2D343E] bg-[#121518] px-3 py-2 focus-within:border-[#3E4856]">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Message #${channelName}`}
          className="flex-1 bg-transparent text-xs text-[#ECEEF0] placeholder-[#6E7784] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#2E9E72] px-3 py-1.5 text-xs font-semibold text-[#0D1411] hover:bg-[#38B584] disabled:opacity-40"
        >
          {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Send
        </button>
      </div>
    </form>
  );
}
