import { useRef, useState } from "react";
import { SmilePlus } from "lucide-react";
import { formatReactionLabel } from "@/lib/slackEmoji";
import { useAppStore } from "@/stores/useAppStore";
import type { Reaction } from "@/types";
import { EmojiPickerPopover } from "./EmojiPickerPopover";

interface MessageReactionsBarProps {
  reactions: Reaction[];
  ownUserId: string | null;
  onReact: (name: string) => void;
}

export function MessageReactionsBar({
  reactions,
  ownUserId,
  onReact,
}: MessageReactionsBarProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const addBtnRef = useRef<HTMLButtonElement>(null);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const customEmojis = useAppStore((s) =>
    activeWorkspaceId ? (s.customEmojisByWorkspace[activeWorkspaceId] ?? null) : null,
  );

  if (reactions.length === 0) return null;

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {reactions.map((r) => {
        const reactedByMe = Boolean(ownUserId && r.users.includes(ownUserId));
        const customUrl = customEmojis?.[r.name];
        return (
          <button
            key={r.name}
            type="button"
            title={`:${r.name}: (click to toggle)`}
            onClick={() => onReact(r.name)}
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors"
            style={
              reactedByMe
                ? {
                    borderColor: "var(--sl-link)",
                    backgroundColor: "color-mix(in srgb, var(--sl-link) 18%, transparent)",
                    color: "var(--sl-link)",
                  }
                : {
                    borderColor: "var(--sl-badge-border)",
                    backgroundColor: "var(--sl-badge-bg)",
                    color: "var(--sl-badge-text)",
                  }
            }
          >
            {customUrl ? (
              <img src={customUrl} alt={`:${r.name}:`} className="h-3.5 w-3.5 object-contain" />
            ) : (
              <span>{formatReactionLabel(r.name)}</span>
            )}
            <span className="font-mono text-[11px] font-medium">{r.count}</span>
          </button>
        );
      })}

      <div className="relative">
        <button
          ref={addBtnRef}
          type="button"
          title="Add reaction"
          onClick={() => setPickerOpen((v) => !v)}
          className="inline-flex h-6 w-7 items-center justify-center rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] text-[var(--sl-text-muted)] hover:border-[var(--sl-link)] hover:text-[var(--sl-text-primary)]"
        >
          <SmilePlus className="h-3.5 w-3.5" />
        </button>
        {pickerOpen && (
          <EmojiPickerPopover
            anchorRef={addBtnRef}
            align="left"
            onSelect={(name) => onReact(name)}
            onClose={() => setPickerOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
