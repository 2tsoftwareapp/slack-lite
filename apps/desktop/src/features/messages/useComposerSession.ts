import { type ChangeEvent, type DragEvent, type RefObject, useRef, useState } from "react";
import { parseGiphyCommand } from "@/lib/gifSearch";
import { useAppStore } from "@/stores/useAppStore";
import { useComposerEditor } from "./useComposerEditor";
import { useComposerKeyBindings } from "./useComposerKeyBindings";
import { useComposerSubmit } from "./useComposerSubmit";
import { useComposerSuggestions } from "./useComposerSuggestions";

export interface ComposerSessionOptions {
  workspaceId?: string | null;
  channelId: string;
  placeholder: string;
  threadTs?: string;
  initialDraft?: string;
  onDraftChange?: (text: string) => void;
  onSend: (text: string) => Promise<boolean>;
  onFileUploaded?: () => void;
  onEditLastMessage?: () => boolean;
  attachFilesRef?: RefObject<((files: File[]) => void) | null>;
}

export function useComposerSession({
  workspaceId = null,
  channelId,
  placeholder,
  threadTs,
  initialDraft = "",
  onDraftChange,
  onSend,
  onFileUploaded,
  onEditLastMessage,
  attachFilesRef,
}: ComposerSessionOptions) {
  const [dragging, setDragging] = useState(false);
  const [activeModal, setActiveModal] = useState<"snippet" | "poll" | "audio" | "video" | null>(
    null,
  );
  const [giphyQuery, setGiphyQuery] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const resetEditorRef = useRef<(expectedDraft: string) => void>(() => {});

  const actions = useComposerSubmit({
    workspaceId,
    channelId,
    threadTs,
    onSend,
    onFileUploaded,
    onReset: (expectedDraft) => resetEditorRef.current(expectedDraft),
  });
  const customEmojis = useAppStore((s) =>
    workspaceId ? (s.customEmojisByWorkspace[workspaceId] ?? null) : null,
  );
  const enterBehavior = useAppStore((s) => s.composerEnterBehavior);
  const editor = useComposerEditor({
    placeholder,
    initialDraft,
    customEmojis,
    onDraftChange,
    onFilePasted: (file) => actions.addFiles([file]),
  });
  resetEditorRef.current = editor.resetEditor;

  const attachAndFocus = (files: FileList | File[]) => {
    actions.addFiles(files);
    requestAnimationFrame(() => editor.tiptap?.commands.focus());
  };
  if (attachFilesRef) attachFilesRef.current = attachAndFocus;

  const activeSuggest = useComposerSuggestions(workspaceId, editor.caretMatch ?? null);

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
    const latest = editor.getDraft();
    const giphy = parseGiphyCommand(latest);
    if (giphy !== null && actions.attachments.length === 0) {
      setGiphyQuery(giphy);
      editor.resetEditor();
      return;
    }
    void actions.submit(latest);
  };

  useComposerKeyBindings({
    editor,
    workspaceId,
    threadTs,
    enterBehavior,
    hasAttachments: actions.attachments.length > 0,
    hasModalOpen: Boolean(activeModal) || Boolean(editor.linkDialog),
    hasSuggest: Boolean(activeSuggest.trigger && activeSuggest.items.length > 0),
    onMoveSuggestUp: activeSuggest.moveUp,
    onMoveSuggestDown: activeSuggest.moveDown,
    onSelectSuggest: () =>
      editor.handleSelectSuggestion(activeSuggest.items[activeSuggest.activeIndex]),
    onDismissSuggest: activeSuggest.dismiss,
    onEditLastMessage:
      editor.draft === "" && actions.attachments.length === 0 ? onEditLastMessage : undefined,
    onOpenSnippet: () => setActiveModal("snippet"),
    onFormat: editor.handleFormat,
    onSubmit: submitLatest,
  });

  return {
    actions,
    editor,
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
  };
}
