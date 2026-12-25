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

export type FormatAction =
  | "bold"
  | "italic"
  | "strike"
  | "link"
  | "ordered"
  | "bullet"
  | "quote"
  | "code"
  | "codeblock";

interface ComposerToolbarProps {
  onFormat: (action: FormatAction) => void;
}

const ITEMS: ReadonlyArray<{ action: FormatAction; title: string; icon: typeof Bold }> = [
  { action: "bold", title: "Bold (*text*)", icon: Bold },
  { action: "italic", title: "Italic (_text_)", icon: Italic },
  { action: "strike", title: "Strikethrough (~text~)", icon: Strikethrough },
  { action: "link", title: "Link (<url|text>)", icon: Link2 },
  { action: "ordered", title: "Ordered list", icon: ListOrdered },
  { action: "bullet", title: "Bulleted list", icon: List },
  { action: "quote", title: "Blockquote", icon: Quote },
  { action: "code", title: "Inline code", icon: Code },
  { action: "codeblock", title: "Code block", icon: FileCode2 },
];

export function applyMarkdownFormat(
  value: string,
  start: number,
  end: number,
  action: FormatAction,
): { next: string; cursor: number } {
  const before = value.slice(0, start);
  const selected = value.slice(start, end);
  const after = value.slice(end);

  const wrap = (prefix: string, suffix = prefix, fallback = "text") => {
    const inner = selected || fallback;
    const next = `${before}${prefix}${inner}${suffix}${after}`;
    return { next, cursor: start + prefix.length + inner.length + suffix.length };
  };

  switch (action) {
    case "bold":
      return wrap("*");
    case "italic":
      return wrap("_");
    case "strike":
      return wrap("~");
    case "code":
      return wrap("`", "`", "code");
    case "codeblock":
      return wrap("```\n", "\n```", "code");
    case "link": {
      const label = selected || "link text";
      const inserted = `<https://|${label}>`;
      return { next: `${before}${inserted}${after}`, cursor: start + 9 };
    }
    case "bullet": {
      const lines = (selected || "item")
        .split("\n")
        .map((l) => `• ${l}`)
        .join("\n");
      return { next: `${before}${lines}${after}`, cursor: start + lines.length };
    }
    case "ordered": {
      const lines = (selected || "item")
        .split("\n")
        .map((l, i) => `${i + 1}. ${l}`)
        .join("\n");
      return { next: `${before}${lines}${after}`, cursor: start + lines.length };
    }
    case "quote": {
      const lines = (selected || "quote")
        .split("\n")
        .map((l) => `> ${l}`)
        .join("\n");
      return { next: `${before}${lines}${after}`, cursor: start + lines.length };
    }
  }
}

export function ComposerToolbar({ onFormat }: ComposerToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-[var(--sl-canvas-border)] px-2.5 py-1.5">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.action}
            type="button"
            title={item.title}
            onClick={() => onFormat(item.action)}
            className="rounded p-1.5 text-[var(--sl-text-muted)] transition-colors hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}
