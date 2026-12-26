import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { BellOff } from "lucide-react";
import { useKeyBindings, useKeyListener } from "@/hooks/useKeyListener";
import { KEYS, type KeyBinding } from "@/lib/keyboard";
import { insertLinkAtRange } from "@/lib/richEditorCommands";
import { editorDomToSlackMrkdwn } from "@/lib/slackRichText";
import { useAppStore } from "@/stores/useAppStore";
import { ComposerAttachmentTray } from "./ComposerAttachmentTray";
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
  attachFilesRef?: React.RefObject<((files: File[]) => void) | null>;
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
  attachFilesRef,
}: MessageComposerProps) {
  const [showToolbar, setShowToolbar] = useState(!compact);
  const [dragging, setDragging] = useState(false);
  const [snippetOpen, setSnippetOpen] = useState(false);

  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resetEditorRef = useRef<() => void>(() => { });

  const actions = useComposerSubmit({
    workspaceId,
    channelId,
    threadTs,
    onSend,
    onFileUploaded,
    onReset: () => resetEditorRef.current(),
  });
  const attachAndFocus = (files: FileList | File[]) => {
    actions.addFiles(files);
    requestAnimationFrame(() => editorRef.current?.focus());
  };
  if (attachFilesRef) attachFilesRef.current = attachAndFocus;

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
      actions.clearFiles();
      actions.setStatusNotice(null);
    },
    onFilePasted: (file) => actions.addFiles([file]),
  });
  resetEditorRef.current = editor.resetEditor;

  const activeSuggest = useComposerSuggestions(workspaceId, editor.caretMatch?.trigger ?? null);

  const handleFilePicked = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) attachAndFocus(e.target.files);
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      attachAndFocus(e.dataTransfer.files);
    }
  };

  const submitLatest = () => {
    const latest = editorRef.current ? editorDomToSlackMrkdwn(editorRef.current) : editor.draft;
    void actions.submit(latest);
  };

  // Allow pressing Enter immediately after dropping files even if focus is outside the editor.
  useKeyListener(
    { key: KEYS.ENTER, handler: () => submitLatest() },
    { enabled: !threadTs && actions.attachments.length > 0 && !snippetOpen && !editor.linkDialog },
  );

  const selectActive = () => editor.handleSelectSuggestion(activeSuggest.items[activeSuggest.activeIndex]);
  const hasSuggest = Boolean(activeSuggest.trigger && activeSuggest.items.length > 0);
  const editorBindings: KeyBinding[] = [
    { key: KEYS.ARROW_UP, allowInInput: true, enabled: hasSuggest, handler: activeSuggest.moveUp },
    { key: KEYS.ARROW_DOWN, allowInInput: true, enabled: hasSuggest, handler: activeSuggest.moveDown },
    { key: KEYS.TAB, allowInInput: true, enabled: hasSuggest, handler: selectActive },
    { key: KEYS.ENTER, allowInInput: true, enabled: hasSuggest, handler: selectActive },
    { key: KEYS.ESCAPE, allowInInput: true, enabled: hasSuggest, handler: activeSuggest.dismiss },
    { key: KEYS.ENTER, mod: true, shift: true, allowInInput: true, enabled: Boolean(workspaceId), handler: () => setSnippetOpen(true) },
    { key: "b", mod: true, allowInInput: true, handler: () => editor.handleFormat("bold") },
    { key: "i", mod: true, allowInInput: true, handler: () => editor.handleFormat("italic") },
    { key: "x", mod: true, shift: true, allowInInput: true, handler: () => editor.handleFormat("strike") },
    { key: "c", mod: true, shift: true, allowInInput: true, handler: () => editor.handleFormat("code") },
    { key: "u", mod: true, shift: true, allowInInput: true, handler: () => editor.handleFormat("link") },
    { key: "7", mod: true, shift: true, allowInInput: true, handler: () => editor.handleFormat("ordered") },
    { key: "8", mod: true, shift: true, allowInInput: true, handler: () => editor.handleFormat("bullet") },
    { key: "9", mod: true, shift: true, allowInInput: true, handler: () => editor.handleFormat("quote") },
    { key: KEYS.ENTER, allowInInput: true, stopPropagation: true, handler: submitLatest },
  ];
  useKeyBindings(editorBindings, { targetRef: editorRef });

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
        className={`relative border bg-[var(--sl-composer-bg)] transition-colors ${dndNotice ? "rounded-b-lg" : "rounded-lg"
          } ${dragging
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
          onPaste={editor.handlePaste}
          className={`sl-rich-editor max-h-52 w-full overflow-y-auto whitespace-pre-wrap break-words bg-transparent px-3.5 pt-2.5 pb-1 text-[14px] leading-[1.46] text-[var(--sl-text-primary)] focus:outline-none ${compact ? "min-h-[34px]" : "min-h-[48px]"
            }`}
        />

        <ComposerAttachmentTray
          attachments={actions.attachments}
          uploading={actions.uploading}
          onRemove={actions.removeFile}
          onCaptionChange={actions.updateCaption}
          onCancelUpload={actions.cancelUpload}
          onSubmit={submitLatest}
        />

        <input ref={fileInputRef} type="file" multiple onChange={handleFilePicked} className="hidden" />
        <ComposerFooterBar
          workspaceId={workspaceId}
          showToolbar={showToolbar}
          canSend={Boolean(editor.draft.trim() || actions.attachments.length > 0)}
          canSchedule={Boolean(editor.draft.trim() && workspaceId && actions.attachments.length === 0)}
          busy={actions.uploading || (sending && actions.attachments.length > 0)}
          onPickFile={() => fileInputRef.current?.click()}
          onOpenSnippet={() => setSnippetOpen(true)}
          onToggleToolbar={() => setShowToolbar((v) => !v)}
          onInsert={editor.insertSnippet}
          onSend={submitLatest}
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
