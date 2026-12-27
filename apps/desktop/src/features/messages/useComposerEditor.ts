import { type ClipboardEvent, type RefObject, useEffect, useRef, useState } from "react";
import {
  type ActiveFormats,
  applyRichFormat,
  applySuggestionAtCaret,
  type CaretTriggerMatch,
  EMPTY_ACTIVE_FORMATS,
  getCaretTrigger,
  getSelectedTextInEditor,
  insertHtmlAtCaret,
  insertPlainTextAtCaret,
  isHttpUrl,
  queryActiveFormats,
  saveEditorRange,
  wrapSelectionWithLink,
} from "@/lib/richEditorCommands";
import {
  editorDomToSlackMrkdwn,
  slackInlineTokenToHtml,
  slackMrkdwnToEditorHtml,
} from "@/lib/slackRichText";
import type { SuggestItem } from "./ComposerSuggestPopover";
import type { FormatAction } from "./ComposerToolbar";

interface UseComposerEditorOptions {
  editorRef: RefObject<HTMLDivElement | null>;
  channelId: string;
  threadTs?: string;
  initialDraft: string;
  customEmojis: Record<string, string> | null;
  onDraftChange?: (text: string) => void;
  onChannelSwitch: () => void;
  onFilePasted: (file: File) => void;
}

/** Manages WYSIWYG draft hydration, debounced sync, formatting, and paste-URL linking. */
export function useComposerEditor({
  editorRef,
  channelId,
  threadTs,
  initialDraft,
  customEmojis,
  onDraftChange,
  onChannelSwitch,
  onFilePasted,
}: UseComposerEditorOptions) {
  const [draft, setDraft] = useState(initialDraft);
  const [activeFormats, setActiveFormats] = useState<ActiveFormats>(EMPTY_ACTIVE_FORMATS);
  const [linkDialog, setLinkDialog] = useState<{ initialText: string; range: Range | null } | null>(
    null,
  );
  const [caretMatch, setCaretMatch] = useState<CaretTriggerMatch | null>(null);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLocalDraftRef = useRef(initialDraft);
  const lastChannelKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const channelKey = `${channelId}:${threadTs ?? ""}`;
    const switchedChannel = lastChannelKeyRef.current !== channelKey;
    lastChannelKeyRef.current = channelKey;

    if (!switchedChannel) {
      if (initialDraft === lastLocalDraftRef.current) return;
      if (editorRef.current && editorRef.current.textContent?.trim()) return;
    }

    lastLocalDraftRef.current = initialDraft;
    setDraft(initialDraft);
    setCaretMatch(null);
    setLinkDialog(null);
    if (switchedChannel) onChannelSwitch();
    if (editorRef.current) {
      editorRef.current.innerHTML = slackMrkdwnToEditorHtml(initialDraft, customEmojis);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId, threadTs, initialDraft]);

  useEffect(
    () => () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    },
    [],
  );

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

  const resetEditor = () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    if (editorRef.current) editorRef.current.innerHTML = "";
    lastLocalDraftRef.current = "";
    setDraft("");
    setCaretMatch(null);
    onDraftChange?.("");
  };

  const insertSnippet = (snippet: string) => {
    const el = editorRef.current;
    if (!el) return;
    const trimmed = snippet.trim();
    const isRichToken = /^<(@|#|!)/.test(trimmed) || /^:[a-z0-9_+-]+:$/i.test(trimmed);
    if (isRichToken) insertHtmlAtCaret(el, slackInlineTokenToHtml(trimmed, customEmojis), true);
    else insertPlainTextAtCaret(el, snippet);
    syncFromEditor();
  };

  const handleFormat = (action: FormatAction) => {
    const el = editorRef.current;
    if (!el) return;
    if (action === "link") {
      setLinkDialog({ initialText: getSelectedTextInEditor(el), range: saveEditorRange(el) });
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

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const file = e.clipboardData.files?.[0];
    if (file) {
      e.preventDefault();
      onFilePasted(file);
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

  return {
    draft,
    activeFormats,
    linkDialog,
    setLinkDialog,
    caretMatch,
    refreshSelectionState,
    syncFromEditor,
    resetEditor,
    insertSnippet,
    handleFormat,
    handleSelectSuggestion,
    handlePaste,
  };
}
