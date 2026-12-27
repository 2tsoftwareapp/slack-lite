import { BellOff } from "lucide-react";
import { type ReactNode, useState } from "react";
import { insertLinkAtRange } from "@/lib/richEditorCommands";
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
import { type ComposerSessionOptions, useComposerSession } from "./useComposerSession";

interface MessageComposerProps extends ComposerSessionOptions {
  placeholder: string;
  sending: boolean;
  compact?: boolean;
  dndNotice?: string | null;
  footerPrefix?: ReactNode;
}

export function MessageComposer({
  placeholder,
  sending,
  compact = false,
  dndNotice = null,
  footerPrefix,
  ...sessionOptions
}: MessageComposerProps) {
  const { workspaceId = null, onSend } = sessionOptions;
  const [showToolbar, setShowToolbar] = useState(!compact);
  const {
    actions,
    editor,
    editorRef,
    activeSuggest,
    enterBehavior,
    activeModal,
    setActiveModal,
    giphyQuery,
    setGiphyQuery,
    dragging,
    setDragging,
    fileInputRef,
    handleFilePicked,
    handleDrop,
    submitLatest,
  } = useComposerSession(sessionOptions);

  const { linkDialog } = editor;

  return (
    <div
      className={`shrink-0 bg-[var(--sl-canvas-bg)] ${compact ? "px-3 pb-3 pt-1" : "px-5 pb-4 pt-1"}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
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
          onSend={(url) => {
            setGiphyQuery(null);
            void onSend(url);
          }}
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

        {linkDialog && (
          <ComposerLinkPopover
            initialText={linkDialog.initialText}
            onInsert={(url, label) => {
              if (editorRef.current) {
                insertLinkAtRange(editorRef.current, linkDialog.range, url, label);
                editor.syncFromEditor();
              }
            }}
            onClose={() => editor.setLinkDialog(null)}
          />
        )}

        {showToolbar && (
          <ComposerToolbar onFormat={editor.handleFormat} activeFormats={editor.activeFormats} />
        )}
        <ComposerSlashHint
          draft={editor.draft}
          onOpenPoll={() => {
            editor.resetEditor();
            setActiveModal("poll");
          }}
        />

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
          className={`sl-rich-editor max-h-52 w-full overflow-y-auto whitespace-pre-wrap break-words bg-transparent px-3.5 pt-2.5 pb-1 text-[14px] leading-[1.46] text-[var(--sl-text-primary)] focus:outline-none ${
            compact ? "min-h-[34px]" : "min-h-[48px]"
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

        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFilePicked}
          className="hidden"
        />
        {footerPrefix}
        <ComposerFooterBar
          workspaceId={workspaceId}
          showToolbar={showToolbar}
          enterBehavior={enterBehavior}
          canSend={Boolean(editor.draft.trim() || actions.attachments.length > 0)}
          canSchedule={Boolean(
            editor.draft.trim() && workspaceId && actions.attachments.length === 0,
          )}
          busy={
            actions.submitting || actions.uploading || (sending && actions.attachments.length > 0)
          }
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

      {activeModal === "snippet" && (
        <ComposerSnippetModal
          onCreate={(f, c, n) => actions.uploadSnippet(f, c, n)}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === "poll" && (
        <QuickPollModal onCreate={onSend} onClose={() => setActiveModal(null)} />
      )}
      {(activeModal === "audio" || activeModal === "video") && (
        <ClipRecorderModal
          initialKind={activeModal}
          onAttachClip={(file, caption) => {
            actions.addFiles([file]);
            if (caption) editor.insertSnippet(caption);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
