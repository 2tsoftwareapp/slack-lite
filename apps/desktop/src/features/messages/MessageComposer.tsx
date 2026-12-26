import { useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from "react";
import { BellOff, Paperclip, X } from "lucide-react";
import { matchComposerShortcut } from "@/lib/composerSuggest";
import { insertLinkAtRange } from "@/lib/richEditorCommands";
import { editorDomToSlackMrkdwn } from "@/lib/slackRichText";
import { useAppStore } from "@/stores/useAppStore";
import { ComposerFooterBar } from "./ComposerFooterBar";
import { ComposerLinkPopover } from "./ComposerLinkPopover";
import { ComposerSnippetModal } from "./ComposerSnippetModal";
import { ComposerSuggestPopover } from "./ComposerSuggestPopover";
import { ComposerToolbar } from "./ComposerToolbar";
import { useComposerEditor } from "./useComposerEditor";
import { useComposerSubmit } from "./useComposerSubmit";
import { useComposerSuggestions } from "./useComposerSuggestions";

interface MessageComposerProps {
  workspaceId?: string | null;
  channelId: string;
  threadTs?: string;
  initialDraft?: string;
  placeholder: string;
  sending: boolean;
  compact?: boolean;
  dndNotice?: string | null;
  onDraftChange?: (text: string) => void;
  onSend: (text: string) => Promise<boolean>;
  onFileUploaded?: () => void;
}

export function MessageComposer({
  workspaceId = null,
  channelId,
  threadTs,
  initialDraft = "",
  placeholder,
  sending,
  compact = false,
  dndNotice = null,
  onDraftChange,
  onSend,
  onFileUploaded,
}: MessageComposerProps) {
  const [showToolbar, setShowToolbar] = useState(!compact);
  const [dragging, setDragging] = useState(false);
  const [snippetOpen, setSnippetOpen] = useState(false);

  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resetEditorRef = useRef<() => void>(() => {});

  const actions = useComposerSubmit({
    workspaceId,
    channelId,
    threadTs,
    sending,
    onSend,
    onFileUploaded,
    onReset: () => resetEditorRef.current(),
  });

  const customEmojis = useAppStore((s) =>
    workspaceId ? (s.customEmojisByWorkspace[workspaceId] ?? null) : null,
  );
  const editor = useComposerEditor({
    editorRef,
    channelId,
    threadTs,
    initialDraft,
    customEmojis,
    onDraftChange,
    onChannelSwitch: () => {
      actions.setPendingFile(null);
      actions.setStatusNotice(null);
    },
    onFilePasted: (file) => actions.setPendingFile(file),
  });
  resetEditorRef.current = editor.resetEditor;

  const activeSuggest = useComposerSuggestions(workspaceId, editor.caretMatch?.trigger ?? null);

  const handleFilePicked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file) actions.setPendingFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) actions.setPendingFile(file);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (activeSuggest.trigger && activeSuggest.items.length > 0) {
      if (e.key === "ArrowUp") { e.preventDefault(); activeSuggest.moveUp(); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); activeSuggest.moveDown(); return; }
      if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing)) {
        e.preventDefault();
        editor.handleSelectSuggestion(activeSuggest.items[activeSuggest.activeIndex]);
        return;
      }
      if (e.key === "Escape") { e.preventDefault(); activeSuggest.dismiss(); return; }
    }

    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "Enter") {
      e.preventDefault();
      if (workspaceId) setSnippetOpen(true);
      return;
    }

    const shortcut = matchComposerShortcut(e);
    if (shortcut) { e.preventDefault(); editor.handleFormat(shortcut); return; }

    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const latest = editorRef.current ? editorDomToSlackMrkdwn(editorRef.current) : editor.draft;
      void actions.submit(latest);
    }
  };

  return (
    <div
      className={`shrink-0 bg-[var(--sl-canvas-bg)] ${compact ? "px-3 pb-3 pt-1" : "px-5 pb-4 pt-1"}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      {actions.statusNotice && (
        <div className="mb-1.5 rounded bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs text-[var(--sl-link)]">
          {actions.statusNotice}
        </div>
      )}

      {dndNotice && (
        <div className="flex items-center gap-2 rounded-t-lg border-x border-t border-[var(--sl-composer-border)] bg-[var(--sl-canvas-surface)] px-3.5 py-2 text-xs text-[var(--sl-text-secondary)]">
          <BellOff className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
          <span>{dndNotice}</span>
        </div>
      )}

      <div
        className={`relative border bg-[var(--sl-composer-bg)] transition-colors ${
          dndNotice ? "rounded-b-lg" : "rounded-lg"
        } ${
          dragging
            ? "border-[var(--sl-link)] ring-1 ring-[var(--sl-link)]"
            : "border-[var(--sl-composer-border)] focus-within:border-[var(--sl-composer-focus-border)]"
        }`}
      >
        {activeSuggest.trigger && (
          <ComposerSuggestPopover
            trigger={activeSuggest.trigger}
            items={activeSuggest.items}
            activeIndex={activeSuggest.activeIndex}
            onSelect={editor.handleSelectSuggestion}
            onHover={activeSuggest.setActiveIndex}
          />
        )}

        {editor.linkDialog && (
          <ComposerLinkPopover
            initialText={editor.linkDialog.initialText}
            onInsert={(url, label) => {
              if (editorRef.current) {
                insertLinkAtRange(editorRef.current, editor.linkDialog!.range, url, label);
                editor.syncFromEditor();
              }
            }}
            onClose={() => editor.setLinkDialog(null)}
          />
        )}

        {showToolbar && (
          <ComposerToolbar onFormat={editor.handleFormat} activeFormats={editor.activeFormats} />
        )}

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          data-placeholder={placeholder}
          onInput={editor.syncFromEditor}
          onKeyUp={editor.refreshSelectionState}
          onMouseUp={editor.refreshSelectionState}
          onKeyDown={handleKeyDown}
          onPaste={editor.handlePaste}
          className={`sl-rich-editor max-h-52 w-full overflow-y-auto whitespace-pre-wrap break-words bg-transparent px-3.5 pt-2.5 pb-1 text-[14px] leading-[1.46] text-[var(--sl-text-primary)] focus:outline-none ${
            compact ? "min-h-[34px]" : "min-h-[48px]"
          }`}
        />

        {actions.pendingFile && (
          <div className="mx-3 mb-1.5 inline-flex items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs text-[var(--sl-text-primary)]">
            <Paperclip className="h-3.5 w-3.5 text-[var(--sl-link)]" />
            <span className="max-w-xs truncate font-medium">{actions.pendingFile.name}</span>
            <button
              type="button"
              onClick={() => actions.setPendingFile(null)}
              className="rounded p-0.5 text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <input ref={fileInputRef} type="file" onChange={handleFilePicked} className="hidden" />
        <ComposerFooterBar
          workspaceId={workspaceId}
          showToolbar={showToolbar}
          canSend={Boolean(editor.draft.trim() || actions.pendingFile)}
          canSchedule={Boolean(editor.draft.trim() && workspaceId)}
          busy={sending || actions.uploading}
          onPickFile={() => fileInputRef.current?.click()}
          onOpenSnippet={() => setSnippetOpen(true)}
          onToggleToolbar={() => setShowToolbar((v) => !v)}
          onInsert={editor.insertSnippet}
          onSend={() => void actions.submit(editor.draft)}
          onSchedule={(ts) => void actions.schedule(editor.draft, ts)}
        />
      </div>

      {snippetOpen && (
        <ComposerSnippetModal
          onCreate={(fileName, content, comment) =>
            actions.uploadSnippet(fileName, content, comment)
          }
          onClose={() => setSnippetOpen(false)}
        />
      )}
    </div>
  );
}
