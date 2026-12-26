import { useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { initialsFrom } from "@/components/ui";
import { useAnchoredPosition } from "@/hooks/useAnchoredPosition";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { formatReactionLabel } from "@/lib/slackEmoji";
import type { Reaction, WorkspaceUser } from "@/types";
import { formatReactorNames, resolveReactors } from "./reactionUsers";

interface ReactionHoverTooltipProps {
  reaction: Reaction;
  anchorRef: RefObject<HTMLElement | null>;
  usersById: Map<string, WorkspaceUser>;
  ownUserId: string | null;
  customUrl?: string;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onViewAll: () => void;
}

/** Portal-rendered hover tooltip showing who reacted with a given emoji. */
export function ReactionHoverTooltip({
  reaction,
  anchorRef,
  usersById,
  ownUserId,
  customUrl,
  onMouseEnter,
  onMouseLeave,
  onViewAll,
}: ReactionHoverTooltipProps) {
  const coords = useAnchoredPosition({
    anchorRef,
    width: 224,
    height: 92,
    align: "left",
    position: "top",
  });
  if (!coords) return null;

  const reactors = resolveReactors(reaction.users, usersById, ownUserId);
  const summary = formatReactorNames(reactors, reaction.count);

  const node = (
    <div
      role="tooltip"
      data-reaction-tooltip={reaction.name}
      style={{ position: "fixed", top: coords.top, left: coords.left }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="z-[120] w-56 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] px-3 py-2.5 text-center text-xs text-[var(--sl-text-primary)] shadow-2xl"
    >
      <div className="mb-1 flex justify-center text-xl leading-none">
        {customUrl ? (
          <img src={customUrl} alt={`:${reaction.name}:`} className="h-6 w-6 object-contain" />
        ) : (
          <span>{formatReactionLabel(reaction.name)}</span>
        )}
      </div>
      <div className="leading-snug">
        <span className="font-semibold">{summary}</span>{" "}
        <span className="text-[var(--sl-text-muted)]">reacted with :{reaction.name}:</span>
      </div>
      <button
        type="button"
        data-open-reactions-modal="true"
        onClick={(e) => {
          e.stopPropagation();
          onViewAll();
        }}
        className="mt-1.5 text-[11px] font-medium text-[var(--sl-link)] hover:underline"
      >
        View all reactions
      </button>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(node, document.body) : node;
}

interface ReactionsDetailModalProps {
  reactions: Reaction[];
  initialEmoji: string;
  usersById: Map<string, WorkspaceUser>;
  ownUserId: string | null;
  customEmojis: Record<string, string> | null;
  onClose: () => void;
}

/** Official Slack-style modal listing everyone who reacted to a message, filterable by emoji tab. */
export function ReactionsDetailModal({
  reactions,
  initialEmoji,
  usersById,
  ownUserId,
  customEmojis,
  onClose,
}: ReactionsDetailModalProps) {
  const [selected, setSelected] = useState<string>(initialEmoji);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDismissibleLayer(true, onClose, dialogRef);

  const totalAll = reactions.reduce((sum, r) => sum + r.count, 0);
  const visibleReactions =
    selected === "__all__" ? reactions : reactions.filter((r) => r.name === selected);

  const rows = visibleReactions.flatMap((r) =>
    resolveReactors(r.users, usersById, ownUserId).map((reactor) => ({
      key: `${r.name}:${reactor.userId}`,
      emoji: r.name,
      reactor,
    })),
  );

  const modal = (
    <div
      data-reactions-modal="true"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 p-4"
    >
      <div
        ref={dialogRef}
        className="flex max-h-[75vh] w-full max-w-md flex-col rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-4 py-3">
          <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Reactions</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--sl-canvas-border)] px-4 pt-2">
          <button
            type="button"
            data-reaction-modal-tab="__all__"
            onClick={() => setSelected("__all__")}
            className={`shrink-0 border-b-2 px-2.5 pb-2 text-xs font-semibold ${
              selected === "__all__"
                ? "border-[var(--sl-link)] text-[var(--sl-text-primary)]"
                : "border-transparent text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
            }`}
          >
            All {totalAll}
          </button>
          {reactions.map((r) => {
            const url = customEmojis?.[r.name];
            return (
              <button
                key={r.name}
                type="button"
                data-reaction-modal-tab={r.name}
                onClick={() => setSelected(r.name)}
                className={`inline-flex shrink-0 items-center gap-1 border-b-2 px-2.5 pb-2 text-xs font-semibold ${
                  selected === r.name
                    ? "border-[var(--sl-link)] text-[var(--sl-text-primary)]"
                    : "border-transparent text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
                }`}
              >
                {url ? (
                  <img src={url} alt={`:${r.name}:`} className="h-3.5 w-3.5 object-contain" />
                ) : (
                  <span>{formatReactionLabel(r.name)}</span>
                )}
                <span className="font-mono text-[11px]">{r.count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto px-3 py-2.5">
          {rows.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--sl-text-muted)]">
              No reactors found.
            </div>
          ) : (
            rows.map(({ key, emoji, reactor }) => {
              const url = customEmojis?.[emoji];
              return (
                <div
                  key={key}
                  data-reaction-modal-user={reactor.userId}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--sl-canvas-hover)]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {reactor.avatarUrl ? (
                      <img
                        src={reactor.avatarUrl}
                        alt={reactor.name}
                        className="h-7 w-7 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--sl-badge-bg)] text-[10px] font-bold text-[var(--sl-text-primary)]">
                        {initialsFrom(reactor.name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--sl-text-primary)]">
                        {reactor.name}
                      </div>
                      {reactor.handle && (
                        <div className="truncate text-[11px] text-[var(--sl-text-muted)]">
                          @{reactor.handle}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm">
                    {url ? (
                      <img src={url} alt={`:${emoji}:`} className="h-4 w-4 object-contain" />
                    ) : (
                      formatReactionLabel(emoji)
                    )}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
