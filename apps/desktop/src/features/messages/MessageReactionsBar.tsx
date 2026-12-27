import { useQuery } from "@tanstack/react-query";
import { SmilePlus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { queryKeys } from "@/lib/queryClient";
import { formatReactionLabel, resolveSlackEmoji, useFullEmojiReady } from "@/lib/slackEmoji";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Reaction } from "@/types";
import { EmojiPickerPopover } from "./EmojiPickerPopover";
import { ReactionHoverTooltip, ReactionsDetailModal } from "./ReactionsDetailModal";

interface MessageReactionsBarProps {
  reactions: Reaction[];
  ownUserId: string | null;
  onReact: (name: string) => void;
}

export function MessageReactionsBar({ reactions, ownUserId, onReact }: MessageReactionsBarProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [hoveredEmoji, setHoveredEmoji] = useState<string | null>(null);
  const [modalEmoji, setModalEmoji] = useState<string | null>(null);

  const addBtnRef = useRef<HTMLButtonElement>(null);
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hideTimerRef = useRef<number | null>(null);

  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const customEmojis = useAppStore((s) =>
    activeWorkspaceId ? (s.customEmojisByWorkspace[activeWorkspaceId] ?? null) : null,
  );
  const needsFullEmoji = reactions.some(
    (r) => !customEmojis?.[r.name] && !resolveSlackEmoji(r.name),
  );
  useFullEmojiReady(needsFullEmoji);

  const usersQuery = useQuery({
    queryKey: queryKeys.workspaceUsers(activeWorkspaceId ?? ""),
    enabled: Boolean(activeWorkspaceId && (hoveredEmoji || modalEmoji)),
    queryFn: () => tauriApi.listWorkspaceUsers(activeWorkspaceId!),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const usersById = useMemo(
    () => new Map((usersQuery.data ?? []).map((u) => [u.id, u])),
    [usersQuery.data],
  );

  if (reactions.length === 0) return null;

  const cancelHide = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };
  const scheduleHide = () => {
    cancelHide();
    hideTimerRef.current = window.setTimeout(() => setHoveredEmoji(null), 140);
  };

  const hoveredReaction = hoveredEmoji
    ? (reactions.find((r) => r.name === hoveredEmoji) ?? null)
    : null;

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {reactions.map((r) => {
        const reactedByMe = Boolean(ownUserId && r.users.includes(ownUserId));
        const customUrl = customEmojis?.[r.name];
        return (
          <button
            key={r.name}
            ref={(el) => {
              pillRefs.current[r.name] = el;
            }}
            type="button"
            data-reaction-pill={r.name}
            onMouseEnter={() => {
              cancelHide();
              setHoveredEmoji(r.name);
            }}
            onMouseLeave={scheduleHide}
            onFocus={() => {
              cancelHide();
              setHoveredEmoji(r.name);
            }}
            onBlur={scheduleHide}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setHoveredEmoji(null);
              setModalEmoji(r.name);
            }}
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

      {hoveredReaction && !modalEmoji && (
        <ReactionHoverTooltip
          reaction={hoveredReaction}
          anchorRef={{ current: pillRefs.current[hoveredReaction.name] ?? null }}
          usersById={usersById}
          ownUserId={ownUserId}
          customUrl={customEmojis?.[hoveredReaction.name]}
          onMouseEnter={cancelHide}
          onMouseLeave={scheduleHide}
          onViewAll={() => {
            setHoveredEmoji(null);
            setModalEmoji(hoveredReaction.name);
          }}
        />
      )}

      {modalEmoji && (
        <ReactionsDetailModal
          reactions={reactions}
          initialEmoji={modalEmoji}
          usersById={usersById}
          ownUserId={ownUserId}
          customEmojis={customEmojis}
          onClose={() => setModalEmoji(null)}
        />
      )}
    </div>
  );
}
