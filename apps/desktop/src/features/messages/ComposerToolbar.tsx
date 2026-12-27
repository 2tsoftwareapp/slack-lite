import {
  Bold,
  Code,
  FileCode2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Strikethrough,
} from "lucide-react";
import type { FormatAction } from "@/lib/composerFormat";
import { type ActiveFormats, EMPTY_ACTIVE_FORMATS } from "@/lib/richEditorCommands";

export { applyMarkdownFormat, type FormatAction } from "@/lib/composerFormat";

interface ComposerToolbarProps {
  onFormat: (action: FormatAction) => void;
  activeFormats?: ActiveFormats;
}

type ToolbarGroup = ReadonlyArray<{
  action: FormatAction;
  title: string;
  icon: typeof Bold;
  activeKey?: keyof ActiveFormats;
}>;

const GROUPS: ReadonlyArray<ToolbarGroup> = [
  [
    { action: "bold", title: "Bold · ⌘B", icon: Bold, activeKey: "bold" },
    { action: "italic", title: "Italic · ⌘I", icon: Italic, activeKey: "italic" },
    { action: "strike", title: "Strikethrough · ⌘⇧X", icon: Strikethrough, activeKey: "strike" },
  ],
  [
    { action: "link", title: "Link · ⌘⇧U", icon: Link2 },
    { action: "ordered", title: "Ordered list · ⌘⇧7", icon: ListOrdered, activeKey: "ordered" },
    { action: "bullet", title: "Bulleted list · ⌘⇧8", icon: List, activeKey: "bullet" },
  ],
  [{ action: "quote", title: "Blockquote · ⌘⇧9", icon: Quote, activeKey: "quote" }],
  [
    { action: "code", title: "Inline code · ⌘⇧C", icon: Code, activeKey: "code" },
    { action: "codeblock", title: "Code block", icon: FileCode2, activeKey: "codeblock" },
  ],
];

export function ComposerToolbar({
  onFormat,
  activeFormats = EMPTY_ACTIVE_FORMATS,
}: ComposerToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-0.5 rounded-t-lg bg-[var(--sl-canvas-surface)]/55 px-2 py-1">
      {GROUPS.map((group, gIdx) => (
        <div key={gIdx} className="flex items-center gap-0.5">
          {gIdx > 0 && <span className="mx-1 h-4 w-px bg-[var(--sl-canvas-border)]" />}
          {group.map((item) => {
            const Icon = item.icon;
            const isActive = item.activeKey ? activeFormats[item.activeKey] : false;
            return (
              <button
                key={item.action}
                type="button"
                title={item.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onFormat(item.action)}
                className={`rounded p-1.5 transition-colors ${
                  isActive
                    ? "bg-[var(--sl-link)]/20 text-[var(--sl-link)]"
                    : "text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
