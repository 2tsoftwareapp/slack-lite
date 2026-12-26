import { useRef, useState } from "react";
import { RotateCcw, SmilePlus } from "lucide-react";
import { EmojiPickerPopover } from "@/features/messages/EmojiPickerPopover";
import {
  isDefaultQuickReactions,
  type QuickReactionSlotIndex,
} from "@/lib/quickReactionsPrefs";
import {
  formatReactionLabel,
  resolveSlackEmoji,
  useFullEmojiReady,
} from "@/lib/slackEmoji";
import { useAppStore } from "@/stores/useAppStore";

const SLOT_INDICES: ReadonlyArray<QuickReactionSlotIndex> = [0, 1, 2];

/** Slack-style Settings card for customizing the 3 hover quick-reaction buttons. */
export function QuickReactionsSettingsCard() {
  const quickReactions = useAppStore((s) => s.quickReactions);
  const quickReactionsEnabled = useAppStore((s) => s.quickReactionsEnabled);
  const setQuickReactionSlot = useAppStore((s) => s.setQuickReactionSlot);
  const setQuickReactionsEnabled = useAppStore((s) => s.setQuickReactionsEnabled);
  const resetQuickReactions = useAppStore((s) => s.resetQuickReactions);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const customEmojis = useAppStore((s) =>
    activeWorkspaceId ? (s.customEmojisByWorkspace[activeWorkspaceId] ?? null) : null,
  );

  const [editingSlot, setEditingSlot] = useState<QuickReactionSlotIndex | null>(null);
  const slotBtnRefs = useRef<Array<HTMLButtonElement | null>>([null, null, null]);
  const activeAnchorRef = useRef<HTMLButtonElement | null>(null);

  const needsFullEmoji = quickReactions.some(
    (name) => !customEmojis?.[name] && !resolveSlackEmoji(name),
  );
  useFullEmojiReady(needsFullEmoji);

  const isDefault = isDefaultQuickReactions(quickReactions);

  return (
    <section
      data-quick-reactions-settings="true"
      className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      <div className="mb-3 flex items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <SmilePlus className="h-4 w-4 text-[var(--sl-link)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
              One-click reactions
            </h2>
            <p className="text-xs text-[var(--sl-text-muted)]">
              Choose the 3 emojis shown in the message hover toolbar
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={quickReactionsEnabled}
          data-quick-reactions-toggle="true"
          onClick={() => setQuickReactionsEnabled(!quickReactionsEnabled)}
          className={`inline-flex shrink-0 items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
            quickReactionsEnabled
              ? "border-[var(--sl-link)] bg-[var(--sl-link)]/10 text-[var(--sl-text-primary)]"
              : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
          }`}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor: quickReactionsEnabled
                ? "var(--sl-presence-online)"
                : "var(--sl-text-muted)",
            }}
          />
          {quickReactionsEnabled ? "Shown on hover" : "Hidden"}
        </button>
      </div>

      <div
        className={`grid grid-cols-3 gap-2.5 transition-opacity ${
          quickReactionsEnabled ? "opacity-100" : "opacity-50"
        }`}
      >
        {SLOT_INDICES.map((slotIdx) => {
          const code = quickReactions[slotIdx];
          const customUrl = customEmojis?.[code];
          const isEditing = editingSlot === slotIdx;

          return (
            <button
              key={slotIdx}
              ref={(el) => {
                slotBtnRefs.current[slotIdx] = el;
              }}
              type="button"
              disabled={!quickReactionsEnabled}
              data-quick-reaction-slot={slotIdx}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => {
                if (isEditing) {
                  setEditingSlot(null);
                  return;
                }
                activeAnchorRef.current = slotBtnRefs.current[slotIdx];
                setEditingSlot(slotIdx);
              }}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed ${
                isEditing
                  ? "border-[var(--sl-link)] bg-[var(--sl-link)]/10"
                  : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] hover:bg-[var(--sl-canvas-hover)]"
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--sl-canvas-surface)] text-base">
                {customUrl ? (
                  <img
                    src={customUrl}
                    alt={`:${code}:`}
                    className="h-5 w-5 object-contain"
                  />
                ) : (
                  formatReactionLabel(code)
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-[var(--sl-text-muted)]">
                  Slot {slotIdx + 1}
                </span>
                <span className="block truncate font-mono text-xs text-[var(--sl-text-primary)]">
                  :{code}:
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[var(--sl-text-muted)]">
        <span>Click any slot to pick a standard, skin-tone, or custom emoji.</span>
        {!isDefault && (
          <button
            type="button"
            data-quick-reactions-reset="true"
            onClick={resetQuickReactions}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-1 text-[11px] font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset defaults
          </button>
        )}
      </div>

      {editingSlot !== null && (
        <EmojiPickerPopover
          key={editingSlot}
          anchorRef={activeAnchorRef}
          align="left"
          position="bottom"
          onSelect={(shortcode) => {
            setQuickReactionSlot(editingSlot, shortcode);
            setEditingSlot(null);
          }}
          onClose={() => setEditingSlot(null)}
        />
      )}
    </section>
  );
}
