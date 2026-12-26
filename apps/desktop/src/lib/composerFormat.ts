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
