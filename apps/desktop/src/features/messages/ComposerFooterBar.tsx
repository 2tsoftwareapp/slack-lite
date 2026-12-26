import { useRef, useState } from "react";
import {
  AtSign,
  ChevronDown,
  FileCode2,
  Loader2,
  Plus,
  SendHorizontal,
  Slash,
  Smile,
  Upload,
  X,
} from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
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
  onOpenSnippet: () => void;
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
  onOpenSnippet,
  onToggleToolbar,
  onInsert,
  onSend,
  onSchedule,
}: ComposerFooterBarProps) {
  const [plusOpen, setPlusOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const plusRef = useRef<HTMLDivElement>(null);
  const emojiBtnRef = useRef<HTMLButtonElement>(null);
  useDismissibleLayer(plusOpen, () => setPlusOpen(false), plusRef);

  const closeAll = () => {
    setPlusOpen(false);
    setEmojiOpen(false);
    setMentionOpen(false);
    setScheduleOpen(false);
  };

  return (
    <div className="relative flex items-center justify-between px-2 pb-1.5 pt-1">
      <div className="flex items-center gap-0.5">
        <div ref={plusRef} className="relative">
          <button
            type="button"
            title="Attach or create"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const next = !plusOpen;
              closeAll();
              setPlusOpen(next);
            }}
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
              plusOpen
                ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                : "bg-[var(--sl-canvas-surface)] text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            }`}
          >
            {plusOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-4 w-4" />}
          </button>

          {plusOpen && (
            <div className="absolute bottom-9 left-0 z-50 w-64 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1.5 text-xs shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setPlusOpen(false);
                  onOpenSnippet();
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-[var(--sl-text-primary)] hover:bg-[var(--sl-link)] hover:text-white"
              >
                <span className="inline-flex items-center gap-2.5">
                  <FileCode2 className="h-4 w-4" />
                  Text snippet
                </span>
                <span className="font-mono text-[10px] opacity-75">⌘⇧Enter</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlusOpen(false);
                  onPickFile();
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[var(--sl-text-primary)] hover:bg-[var(--sl-link)] hover:text-white"
              >
                <Upload className="h-4 w-4" />
                Upload from your computer
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          title={showToolbar ? "Hide formatting" : "Show formatting"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onToggleToolbar}
          className={`rounded px-1.5 py-1 text-xs font-semibold transition-colors hover:bg-[var(--sl-canvas-hover)] ${
            showToolbar
              ? "text-[var(--sl-text-primary)] underline underline-offset-4"
              : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
          }`}
        >
          Aa
        </button>

        <div className="relative">
          <button
            ref={emojiBtnRef}
            type="button"
            title="Emoji"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const next = !emojiOpen;
              closeAll();
              setEmojiOpen(next);
            }}
            className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <Smile className="h-4 w-4" />
          </button>
          {emojiOpen && (
            <EmojiPickerPopover
              anchorRef={emojiBtnRef}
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
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const next = !mentionOpen;
                closeAll();
                setMentionOpen(next);
              }}
              className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              <AtSign className="h-4 w-4" />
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

        <span className="mx-1 h-4 w-px bg-[var(--sl-canvas-border)]" />

        <button
          type="button"
          title="Run slash command"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert("/")}
          className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded border border-current">
            <Slash className="h-2.5 w-2.5" />
          </span>
        </button>
      </div>

      <div className="relative inline-flex items-center">
        <button
          type="button"
          title="Send now (Enter)"
          onClick={onSend}
          disabled={!canSend || busy}
          className={`inline-flex h-7 items-center justify-center rounded-l-md px-2.5 transition-colors ${
            canSend && !busy
              ? "bg-[var(--sl-accent)] text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
              : "bg-transparent text-[var(--sl-text-muted)]/50"
          }`}
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <SendHorizontal className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          title="Schedule for later"
          disabled={!canSchedule || busy}
          onClick={() => setScheduleOpen((v) => !v)}
          className={`inline-flex h-7 items-center justify-center rounded-r-md px-1.5 transition-colors ${
            canSchedule && !busy
              ? "border-l border-black/20 bg-[var(--sl-accent)] text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
              : "border-l border-[var(--sl-canvas-border)]/50 bg-transparent text-[var(--sl-text-muted)]/50"
          }`}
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
