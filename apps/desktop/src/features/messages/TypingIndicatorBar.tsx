import { useMemo } from "react";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { useAppStore } from "@/stores/useAppStore";

interface TypingIndicatorBarProps {
  channelId: string;
}

export function TypingIndicatorBar({ channelId }: TypingIndicatorBarProps) {
  const entries = useRealtimeStore((s) => s.typingByChannel[channelId]);
  const conversations = useAppStore((s) => s.conversations);
  const messages = useAppStore((s) => s.messages);

  const label = useMemo(() => {
    if (!entries || entries.length === 0) return null;
    const names = entries.map((e) => {
      const dm = conversations.find((c) => c.dmUserId === e.userId);
      if (dm?.name) return dm.name;
      const msg = messages.find((m) => m.userId === e.userId && m.userName);
      return msg?.userName || "Someone";
    });
    if (names.length === 1) return `${names[0]} is typing…`;
    if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
    return `${names[0]}, ${names[1]} and ${names.length - 2} more are typing…`;
  }, [entries, conversations, messages]);

  if (!label) return null;

  return (
    <div className="px-5 pb-1 text-[11px] font-medium text-[var(--sl-text-muted)]">
      {label}
    </div>
  );
}
