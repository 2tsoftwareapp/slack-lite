import { useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import { BellOff } from "lucide-react";
import { parseGiphyCommand } from "@/lib/gifSearch";
import { findLastEditableMessageTs } from "@/lib/keyboard/powerShortcuts";
import { insertLinkAtRange } from "@/lib/richEditorCommands";
import { editorDomToSlackMrkdwn } from "@/lib/slackRichText";
import { useAppStore } from "@/stores/useAppStore";
import { ClipRecorderModal } from "./ClipRecorderModal";
import { ComposerAttachmentTray } from "./ComposerAttachmentTray";
import { ComposerFooterBar } from "./ComposerFooterBar";
import { ComposerLinkPopover } from "./ComposerLinkPopover";
import { ComposerSlashHint } from "./ComposerSlashHint";
import { ComposerSnippetModal } from "./ComposerSnippetModal";
import { ComposerSuggestPopover } from "./ComposerSuggestPopover";
import { ComposerToolbar } from "./ComposerToolbar";
import { GifShuffleCard } from "./GifShuffleCard";
import { QuickPollModal } from "./QuickPollModal";
import { useComposerEditor } from "./useComposerEditor";
import { useComposerKeyBindings } from "./useComposerKeyBindings";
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
  footerPrefix?: ReactNode;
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
  footerPrefix,
  onDraftChange,
  onSend,
  onFileUploaded,
  attachFilesRef,
}: MessageComposerProps) {
  const [showToolbar, setShowToolbar] = useState(!compact);
  const [dragging, setDragging] = useState(false);
  const [activeModal, setActiveModal] = useState<"snippet" | "poll" | "audio" | "video" | null>(null);
  const [giphyQuery, setGiphyQuery] = useState<string | null>(null);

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
  const enterBehavior = useAppStore((s) => s.composerEnterBehavior);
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
    const giphy = parseGiphyCommand(latest);
    if (giphy !== null && actions.attachments.length === 0) {
      setGiphyQuery(giphy);
      editor.resetEditor();
      return;
    }
    void actions.submit(latest);
  };

  const handleEditLastMessage = () => {
    if (threadTs) return;
    const current = editorRef.current ? editorDomToSlackMrkdwn(editorRef.current).trim() : editor.draft.trim();
    if (current.length > 0) return;
    const s = useAppStore.getState();
    const myId = s.workspaces.find((w) => w.id === workspaceId)?.userId ?? null;
    const lastTs = findLastEditableMessageTs(s.messages, myId);
    if (lastTs) s.requestEditMessage(lastTs);
  };

  useComposerKeyBindings({
    editorRef, workspaceId, threadTs, enterBehavior,
    hasAttachments: actions.attachments.length > 0,
    hasModalOpen: Boolean(activeModal) || Boolean(editor.linkDialog),
    hasSuggest: Boolean(activeSuggest.trigger && activeSuggest.items.length > 0),
    onMoveSuggestUp: activeSuggest.moveUp, onMoveSuggestDown: activeSuggest.moveDown,
    onSelectSuggest: () => editor.handleSelectSuggestion(activeSuggest.items[activeSuggest.activeIndex]),
    onDismissSuggest: activeSuggest.dismiss,
    onEditLastMessage: !threadTs ? handleEditLastMessage : undefined,
    onOpenSnippet: () => setActiveModal("snippet"),
    onFormat: editor.handleFormat, onSubmit: submitLatest,
  });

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
      {giphyQuery !== null && (
        <GifShuffleCard
          query={giphyQuery}
          onSend={(url) => { setGiphyQuery(null); void onSend(url); }}
          onCancel={() => setGiphyQuery(null)}
        />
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
        <ComposerSlashHint draft={editor.draft} onOpenPoll={() => { editor.resetEditor(); setActiveModal("poll"); }} />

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
        {footerPrefix}
        <ComposerFooterBar
          workspaceId={workspaceId}
          showToolbar={showToolbar}
          enterBehavior={enterBehavior}
          canSend={Boolean(editor.draft.trim() || actions.attachments.length > 0)}
          canSchedule={Boolean(editor.draft.trim() && workspaceId && actions.attachments.length === 0)}
          busy={actions.uploading || (sending && actions.attachments.length > 0)}
          onPickFile={() => fileInputRef.current?.click()}
          onOpenSnippet={() => setActiveModal("snippet")}
          onOpenPoll={() => setActiveModal("poll")}
          onRecordClip={(kind) => setActiveModal(kind)}
          onToggleToolbar={() => setShowToolbar((v) => !v)}
          onInsert={editor.insertSnippet}
          onSendGif={(url) => void onSend(url)}
          onSend={submitLatest}
          onSchedule={(ts) => void actions.schedule(editor.draft, ts)}
        />
      </div>

      {activeModal === "snippet" && <ComposerSnippetModal onCreate={(f, c, n) => actions.uploadSnippet(f, c, n)} onClose={() => setActiveModal(null)} />}
      {activeModal === "poll" && <QuickPollModal onCreate={onSend} onClose={() => setActiveModal(null)} />}
      {(activeModal === "audio" || activeModal === "video") && (
        <ClipRecorderModal initialKind={activeModal} onAttachClip={(file, caption) => { actions.addFiles([file]); if (caption) editor.insertSnippet(caption); }} onClose={() => setActiveModal(null)} />
      )}
    </div>
  );
}
