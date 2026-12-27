import {
  AtSign,
  ChevronDown,
  Loader2,
  Mic,
  SendHorizontal,
  Slash,
  Smile,
  Video,
} from "lucide-react";
import { useRef, useState } from "react";
import { formatShortcut, KEYS } from "@/lib/keyboard";
import type { ComposerEnterBehavior } from "@/stores/slices/types";
import { ComposerPlusMenu } from "./ComposerPlusMenu";
import { EmojiPickerPopover } from "./EmojiPickerPopover";
import { GifPickerPopover } from "./GifPickerPopover";
import { MentionPopover } from "./MentionPopover";
import { ScheduleSendPopover } from "./ScheduleSendPopover";

interface ComposerFooterBarProps {
  workspaceId: string | null;
  showToolbar: boolean;
  enterBehavior?: ComposerEnterBehavior;
  canSend: boolean;
  canSchedule: boolean;
  busy: boolean;
  onPickFile: () => void;
  onOpenSnippet: () => void;
  onOpenPoll: () => void;
  onRecordClip?: (kind: "audio" | "video") => void;
  onToggleToolbar: () => void;
  onInsert: (snippet: string) => void;
  onSendGif?: (url: string) => void;
  onSend: () => void;
  onSchedule: (postAtSecs: number) => void;
}

export function ComposerFooterBar({
  workspaceId,
  showToolbar,
  enterBehavior = "send",
  canSend,
  canSchedule,
  busy,
  onPickFile,
  onOpenSnippet,
  onOpenPoll,
  onRecordClip,
  onToggleToolbar,
  onInsert,
  onSendGif,
  onSend,
  onSchedule,
}: ComposerFooterBarProps) {
  const [plusOpen, setPlusOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const emojiBtnRef = useRef<HTMLButtonElement>(null);
  const gifBtnRef = useRef<HTMLButtonElement>(null);

  const closeAll = () => {
    setPlusOpen(false);
    setEmojiOpen(false);
    setGifOpen(false);
    setMentionOpen(false);
    setScheduleOpen(false);
  };

  return (
    <div className="relative flex items-center justify-between px-2 pb-1.5 pt-1">
      <div className="flex items-center gap-0.5">
        <ComposerPlusMenu
          open={plusOpen}
          onToggle={() => {
            const next = !plusOpen;
            closeAll();
            setPlusOpen(next);
          }}
          onClose={() => setPlusOpen(false)}
          onOpenSnippet={onOpenSnippet}
          onOpenPoll={onOpenPoll}
          onPickFile={onPickFile}
        />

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

        <div className="relative">
          <button
            ref={gifBtnRef}
            type="button"
            title="Search GIFs"
            data-open-gif-btn="true"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const next = !gifOpen;
              closeAll();
              setGifOpen(next);
            }}
            className="rounded px-1.5 py-1 font-mono text-[10px] font-bold tracking-tight text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            GIF
          </button>
          {gifOpen && (
            <GifPickerPopover
              anchorRef={gifBtnRef}
              onSelect={(gif) => {
                if (onSendGif) onSendGif(gif.url);
                else onInsert(`${gif.url} `);
              }}
              onClose={() => setGifOpen(false)}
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
        {onRecordClip && (
          <>
            <button
              type="button"
              data-record-audio-btn="true"
              title="Record voice clip"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onRecordClip("audio")}
              className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              <Mic className="h-4 w-4" />
            </button>
            <button
              type="button"
              data-record-video-btn="true"
              title="Record video clip"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onRecordClip("video")}
              className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              <Video className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      <div className="relative inline-flex items-center">
        <button
          type="button"
          title={
            enterBehavior === "newline"
              ? `Send now (${formatShortcut({ key: KEYS.ENTER, mod: true })})`
              : "Send now (Enter)"
          }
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
          <ScheduleSendPopover onSchedule={onSchedule} onClose={() => setScheduleOpen(false)} />
        )}
      </div>
    </div>
  );
}
