import { EditorContent } from "@tiptap/react";
import { ComposerLinkPopover } from "./ComposerLinkPopover";
import { ComposerToolbar } from "./ComposerToolbar";
import type { useSlackMessageEditor } from "./useSlackMessageEditor";

export function SlackMessageEditor({
  editor,
  size = "default",
  toolbar = false,
}: {
  editor: ReturnType<typeof useSlackMessageEditor>;
  size?: "default" | "compact" | "edit";
  toolbar?: boolean;
}) {
  return (
    <>
      {editor.linkDialog && (
        <ComposerLinkPopover
          initialText={editor.linkDialog.initialText}
          onInsert={editor.insertLink}
          onClose={editor.closeLinkDialog}
        />
      )}
      {toolbar && <ComposerToolbar editor={editor.tiptap} onFormat={editor.handleFormat} />}
      <div ref={editor.editorRef}>
        <EditorContent
          editor={editor.tiptap}
          className={`sl-rich-editor max-h-52 w-full overflow-y-auto whitespace-pre-wrap break-words bg-transparent text-[var(--sl-text-primary)] [&_.tiptap]:outline-none [&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-[var(--sl-text-muted)] [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)] ${
            size === "edit"
              ? "[&_.tiptap]:min-h-9 [&_.tiptap]:px-2 [&_.tiptap]:py-1.5 text-[13px]"
              : `[&_.tiptap]:px-3.5 [&_.tiptap]:pt-2.5 [&_.tiptap]:pb-1 text-[14px] leading-[1.46] ${
                  size === "compact" ? "[&_.tiptap]:min-h-[34px]" : "[&_.tiptap]:min-h-[48px]"
                }`
          }`}
        />
      </div>
    </>
  );
}
