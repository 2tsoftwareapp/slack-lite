import {
  useEffect, useRef, useState,
  type ChangeEvent, type ClipboardEvent, type DragEvent, type KeyboardEvent,
} from "react";
import { BellOff, Paperclip, X } from "lucide-react";
import { matchComposerShortcut } from "@/lib/composerSuggest";
import {
  applyRichFormat,
  applySuggestionAtCaret,
  EMPTY_ACTIVE_FORMATS,
  getCaretTrigger,
  getSelectedTextInEditor,
  insertHtmlAtCaret,
  insertLinkAtRange,
  insertPlainTextAtCaret,
  isHttpUrl,
  queryActiveFormats,
  saveEditorRange,
  wrapSelectionWithLink,
  type ActiveFormats,
  type CaretTriggerMatch,
} from "@/lib/richEditorCommands";
import {
  editorDomToSlackMrkdwn,
  slackInlineTokenToHtml,
  slackMrkdwnToEditorHtml,
} from "@/lib/slackRichText";
import { ComposerFooterBar } from "./ComposerFooterBar";
import { ComposerLinkPopover } from "./ComposerLinkPopover";
import { ComposerSnippetModal } from "./ComposerSnippetModal";
import { ComposerSuggestPopover, type SuggestItem } from "./ComposerSuggestPopover";
import { ComposerToolbar, type FormatAction } from "./ComposerToolbar";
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
  workspaceId = null, channelId, threadTs, initialDraft = "", placeholder,
  sending, compact = false, dndNotice = null, onDraftChange, onSend, onFileUploaded,
}: MessageComposerProps) {
  const [draft, setDraft] = useState(initialDraft);
  const [showToolbar, setShowToolbar] = useState(!compact);
  const [dragging, setDragging] = useState(false);
  const [snippetOpen, setSnippetOpen] = useState(false);
  const [activeFormats, setActiveFormats] = useState<ActiveFormats>(EMPTY_ACTIVE_FORMATS);
  const [linkDialog, setLinkDialog] = useState<{ initialText: string; range: Range | null } | null>(null);
  const [caretMatch, setCaretMatch] = useState<CaretTriggerMatch | null>(null);

  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLocalDraftRef = useRef(initialDraft);
  const lastChannelKeyRef = useRef<string | null>(null);

  const suggest = useComposerSuggestions(workspaceId, caretMatch?.trigger ?? null);
  const actions = useComposerSubmit({
    workspaceId, channelId, threadTs, sending, onSend, onFileUploaded,
    onReset: () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (editorRef.current) editorRef.current.innerHTML = "";
      lastLocalDraftRef.current = "";
      setDraft("");
      setCaretMatch(null);
      onDraftChange?.("");
    },
  });

  useEffect(() => {
    const channelKey = `${channelId}:${threadTs ?? ""}`;
    const switchedChannel = lastChannelKeyRef.current !== channelKey;
    lastChannelKeyRef.current = channelKey;

    if (!switchedChannel) {
      // Ignore echoed draft saves from our own typing; only hydrate if drafts loaded asynchronously into an empty editor.
      if (initialDraft === lastLocalDraftRef.current) return;
      if (editorRef.current && editorRef.current.textContent?.trim()) return;
    }

    lastLocalDraftRef.current = initialDraft;
    setDraft(initialDraft);
    setCaretMatch(null);
    setLinkDialog(null);
    if (switchedChannel) {
      actions.setPendingFile(null);
      actions.setStatusNotice(null);
    }
    if (editorRef.current) {
      editorRef.current.innerHTML = slackMrkdwnToEditorHtml(initialDraft, suggest.customEmojis);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId, threadTs, initialDraft]);

  useEffect(() => () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
  }, []);

  const refreshSelectionState = () => {
    const el = editorRef.current;
    if (!el) return;
    setCaretMatch(getCaretTrigger(el));
    setActiveFormats(queryActiveFormats(el));
  };

  const syncFromEditor = () => {
    const el = editorRef.current;
    if (!el) return;
    if (el.innerHTML === "<br>" || el.innerHTML === "<div><br></div>") el.innerHTML = "";
    const next = editorDomToSlackMrkdwn(el);
    lastLocalDraftRef.current = next;
    setDraft(next);
    refreshSelectionState();
    if (!onDraftChange) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => onDraftChange(next), 350);
  };

  const insertSnippet = (snippet: string) => {
    const el = editorRef.current;
    if (!el) return;
    const trimmed = snippet.trim();
    const isRichToken = /^<(@|#|!)/.test(trimmed) || /^:[a-z0-9_+-]+:$/i.test(trimmed);
    if (isRichToken) {
      insertHtmlAtCaret(el, slackInlineTokenToHtml(trimmed, suggest.customEmojis), true);
    } else {
      insertPlainTextAtCaret(el, snippet);
    }
    syncFromEditor();
  };

  const handleFormat = (action: FormatAction) => {
    const el = editorRef.current;
    if (!el) return;
    if (action === "link") {
      setLinkDialog({
        initialText: getSelectedTextInEditor(el),
        range: saveEditorRange(el),
      });
      return;
    }
    applyRichFormat(el, action);
    syncFromEditor();
  };

  const handleSelectSuggestion = (item: SuggestItem) => {
    if (!caretMatch) return;
    applySuggestionAtCaret(caretMatch, item);
    setCaretMatch(null);
    syncFromEditor();
  };

  const handleFilePicked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file) actions.setPendingFile(file);
    e.target.value = "";
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const file = e.clipboardData.files?.[0];
    if (file) {
      e.preventDefault();
      actions.setPendingFile(file);
      return;
    }
    const text = e.clipboardData.getData("text/plain");
    if (text && editorRef.current) {
      e.preventDefault();
      const selected = getSelectedTextInEditor(editorRef.current);
      if (selected.trim() && isHttpUrl(text)) {
        wrapSelectionWithLink(editorRef.current, text.trim(), selected);
      } else {
        insertPlainTextAtCaret(editorRef.current, text);
      }
      syncFromEditor();
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) actions.setPendingFile(file);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (suggest.trigger && suggest.items.length > 0) {
      if (e.key === "ArrowUp") { e.preventDefault(); suggest.moveUp(); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); suggest.moveDown(); return; }
      if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing)) {
        e.preventDefault();
        handleSelectSuggestion(suggest.items[suggest.activeIndex]);
        return;
      }
      if (e.key === "Escape") { e.preventDefault(); suggest.dismiss(); return; }
    }

    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "Enter") {
      e.preventDefault();
      if (workspaceId) setSnippetOpen(true);
      return;
    }

    const shortcut = matchComposerShortcut(e);
    if (shortcut) { e.preventDefault(); handleFormat(shortcut); return; }

    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const latest = editorRef.current ? editorDomToSlackMrkdwn(editorRef.current) : draft;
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
        {suggest.trigger && (
          <ComposerSuggestPopover
            trigger={suggest.trigger}
            items={suggest.items}
            activeIndex={suggest.activeIndex}
            onSelect={handleSelectSuggestion}
            onHover={suggest.setActiveIndex}
          />
        )}

        {linkDialog && (
          <ComposerLinkPopover
            initialText={linkDialog.initialText}
            onInsert={(url, label) => {
              if (editorRef.current) {
                insertLinkAtRange(editorRef.current, linkDialog.range, url, label);
                syncFromEditor();
              }
            }}
            onClose={() => setLinkDialog(null)}
          />
        )}

        {showToolbar && (
          <ComposerToolbar onFormat={handleFormat} activeFormats={activeFormats} />
        )}

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          data-placeholder={placeholder}
          onInput={syncFromEditor}
          onKeyUp={refreshSelectionState}
          onMouseUp={refreshSelectionState}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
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
          canSend={Boolean(draft.trim() || actions.pendingFile)}
          canSchedule={Boolean(draft.trim() && workspaceId)}
          busy={sending || actions.uploading}
          onPickFile={() => fileInputRef.current?.click()}
          onOpenSnippet={() => setSnippetOpen(true)}
          onToggleToolbar={() => setShowToolbar((v) => !v)}
          onInsert={insertSnippet}
          onSend={() => void actions.submit(draft)}
          onSchedule={(ts) => void actions.schedule(draft, ts)}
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
