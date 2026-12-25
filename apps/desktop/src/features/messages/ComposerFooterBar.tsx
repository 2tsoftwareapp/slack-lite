import { useState } from "react";
import { AtSign, ChevronDown, Loader2, Plus, Send, Slash, Smile, Type } from "lucide-react";
import { EmojiPickerPopover } from "./EmojiPickerPopover";
import { MentionPopover } from "./MentionPopover";
import { ScheduleSendPopover } from "./ScheduleSendPopover";

interface ComposerFooterBarProps {
  workspaceId: string | null;
  showToolbar: boolean;
  canSend: boolean;
  canSchedule: boolean;
  busy: boolean;
  onPickFile: () => void;
  onToggleToolbar: () => void;
  onInsert: (snippet: string) => void;
  onSend: () => void;
  onSchedule: (postAtSecs: number) => void;
}

export function ComposerFooterBar({
  workspaceId,
  showToolbar,
  canSend,
  canSchedule,
  busy,
  onPickFile,
  onToggleToolbar,
  onInsert,
  onSend,
  onSchedule,
}: ComposerFooterBarProps) {
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  return (
    <div className="relative flex items-center justify-between px-2.5 pb-2 pt-1">
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          title="Attach & upload file"
          onClick={onPickFile}
          className="rounded-full p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          title={showToolbar ? "Hide formatting" : "Show formatting"}
          onClick={onToggleToolbar}
          className={`rounded p-1.5 hover:bg-[var(--sl-canvas-hover)] ${
            showToolbar ? "text-[var(--sl-text-primary)]" : "text-[var(--sl-text-muted)]"
          }`}
        >
          <Type className="h-3.5 w-3.5" />
        </button>
        <div className="relative">
          <button
            type="button"
            title="Insert emoji"
            onClick={() => {
              setEmojiOpen((v) => !v);
              setMentionOpen(false);
            }}
            className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <Smile className="h-3.5 w-3.5" />
          </button>
          {emojiOpen && (
            <EmojiPickerPopover
              align="left"
              position="top"
              onSelect={(name, unicode) => onInsert(unicode ?? `:${name}: `)}
              onClose={() => setEmojiOpen(false)}
            />
          )}
        </div>
        {workspaceId && (
          <div className="relative">
            <button
              type="button"
              title="Mention someone"
              onClick={() => {
                setMentionOpen((v) => !v);
                setEmojiOpen(false);
              }}
              className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              <AtSign className="h-3.5 w-3.5" />
            </button>
            {mentionOpen && (
              <MentionPopover
                workspaceId={workspaceId}
                onSelect={(token) => onInsert(token)}
                onClose={() => setMentionOpen(false)}
              />
            )}
          </div>
        )}
        <button
          type="button"
          title="Insert slash command"
          onClick={() => onInsert("/")}
          className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <Slash className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="relative inline-flex items-center">
        <button
          type="button"
          onClick={onSend}
          disabled={!canSend || busy}
          className="inline-flex items-center gap-1.5 rounded-l-md bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] transition-colors hover:bg-[var(--sl-accent-hover)] disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Send
        </button>
        <button
          type="button"
          title="Schedule for later"
          disabled={!canSchedule || busy}
          onClick={() => setScheduleOpen((v) => !v)}
          className="rounded-r-md border-l border-black/15 bg-[var(--sl-accent)] px-1.5 py-1 text-[var(--sl-accent-fg)] transition-colors hover:bg-[var(--sl-accent-hover)] disabled:opacity-40"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
        {scheduleOpen && (
          <ScheduleSendPopover
            onSchedule={onSchedule}
            onClose={() => setScheduleOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
