import { type ChangeEvent, type DragEvent, type RefObject, useRef, useState } from "react";
import { parseGiphyCommand } from "@/lib/gifSearch";
import { findLastEditableMessageTs } from "@/lib/keyboard/powerShortcuts";
import { editorDomToSlackMrkdwn } from "@/lib/slackRichText";
import { useAppStore } from "@/stores/useAppStore";
import { useComposerEditor } from "./useComposerEditor";
import { useComposerKeyBindings } from "./useComposerKeyBindings";
import { useComposerSubmit } from "./useComposerSubmit";
import { useComposerSuggestions } from "./useComposerSuggestions";

export interface ComposerSessionOptions {
  workspaceId?: string | null;
  channelId: string;
  threadTs?: string;
  initialDraft?: string;
  onDraftChange?: (text: string) => void;
  onSend: (text: string) => Promise<boolean>;
  onFileUploaded?: () => void;
  attachFilesRef?: RefObject<((files: File[]) => void) | null>;
}

export function useComposerSession({
  workspaceId = null,
  channelId,
  threadTs,
  initialDraft = "",
  onDraftChange,
  onSend,
  onFileUploaded,
  attachFilesRef,
}: ComposerSessionOptions) {
  const [dragging, setDragging] = useState(false);
  const [activeModal, setActiveModal] = useState<"snippet" | "poll" | "audio" | "video" | null>(
    null,
  );
  const [giphyQuery, setGiphyQuery] = useState<string | null>(null);

  const editorRef = useRef<HTMLDivElement>(null);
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
    const current = editorRef.current
      ? editorDomToSlackMrkdwn(editorRef.current).trim()
      : editor.draft.trim();
    if (current.length > 0) return;
    const s = useAppStore.getState();
    const myId = s.workspaces.find((w) => w.id === workspaceId)?.userId ?? null;
    const lastTs = findLastEditableMessageTs(s.messages, myId);
    if (lastTs) s.requestEditMessage(lastTs);
  };

  useComposerKeyBindings({
    editorRef,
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
    onEditLastMessage: !threadTs ? handleEditLastMessage : undefined,
    onOpenSnippet: () => setActiveModal("snippet"),
    onFormat: editor.handleFormat,
    onSubmit: submitLatest,
  });

  return {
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
  };
}
