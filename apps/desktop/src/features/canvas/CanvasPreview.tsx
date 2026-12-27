import { parseCanvasLines } from "./canvasStore";

interface CanvasPreviewProps {
  markdown: string;
  onToggleTask: (lineIndex: number) => void;
}

/** Renders Canvas Markdown with headings, code lines, bullets, and interactive checkboxes. */
export function CanvasPreview({ markdown, onToggleTask }: CanvasPreviewProps) {
  const lines = parseCanvasLines(markdown);

  return (
    <div data-canvas-preview="true" className="space-y-2 text-sm text-[var(--sl-text-primary)]">
      {lines.map((line) => {
        if (line.kind === "empty") return <div key={line.lineIndex} className="h-2" />;
        if (line.kind === "h1")
          return (
            <h1 key={line.lineIndex} className="pt-2 text-xl font-bold">
              {line.text}
            </h1>
          );
        if (line.kind === "h2")
          return (
            <h2 key={line.lineIndex} className="pt-1.5 text-base font-bold">
              {line.text}
            </h2>
          );
        if (line.kind === "code")
          return (
            <pre
              key={line.lineIndex}
              className="rounded bg-[var(--sl-canvas-surface)] px-3 py-1 font-mono text-xs text-[var(--sl-text-secondary)]"
            >
              {line.text}
            </pre>
          );
        if (line.kind === "bullet")
          return (
            <div key={line.lineIndex} className="flex items-start gap-2 pl-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--sl-text-muted)]" />
              <span>{line.text}</span>
            </div>
          );
        if (line.kind === "task")
          return (
            <label
              key={line.lineIndex}
              data-canvas-task-line={line.lineIndex}
              className="flex cursor-pointer items-center gap-2 pl-1"
            >
              <input
                type="checkbox"
                checked={Boolean(line.checked)}
                onChange={() => onToggleTask(line.lineIndex)}
                className="h-3.5 w-3.5 rounded accent-[var(--sl-accent)]"
              />
              <span className={line.checked ? "text-[var(--sl-text-muted)] line-through" : undefined}>
                {line.text}
              </span>
            </label>
          );
        return (
          <p key={line.lineIndex} className="leading-relaxed">
            {line.text}
          </p>
        );
      })}
    </div>
  );
}
