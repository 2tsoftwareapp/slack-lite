import JSZip from "jszip";
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

interface PptxPreviewProps {
  bytes: Uint8Array;
  fileName: string;
}

interface ParsedSlide {
  index: number;
  title: string;
  paragraphs: string[];
}

function extractSlideContent(xml: string, index: number): ParsedSlide {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, "application/xml");
  const paragraphNodes = Array.from(doc.getElementsByTagNameNS("*", "p"));
  const paragraphs: string[] = [];

  for (const p of paragraphNodes) {
    const textNodes = Array.from(p.getElementsByTagNameNS("*", "t"));
    const line = textNodes
      .map((t) => t.textContent ?? "")
      .join("")
      .trim();
    if (line) paragraphs.push(line);
  }

  const [title = `Slide ${index}`, ...rest] = paragraphs;
  return { index, title, paragraphs: rest };
}

export function PptxPreview({ bytes, fileName }: PptxPreviewProps) {
  const [slides, setSlides] = useState<ParsedSlide[] | null>(null);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSlides(null);
    setActive(0);
    setError(null);

    const ext = fileName.split(".").pop()?.toLowerCase();
    if (ext !== "pptx") {
      setError(
        `Inline preview supports .pptx presentations (this file is .${ext ?? "ppt"}). Download to open locally.`,
      );
      return;
    }

    void JSZip.loadAsync(bytes)
      .then(async (zip) => {
        const slidePaths = Object.keys(zip.files)
          .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
          .sort((a, b) => {
            const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
            const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
            return na - nb;
          });

        const parsed: ParsedSlide[] = [];
        for (let i = 0; i < slidePaths.length; i += 1) {
          const xml = await zip.files[slidePaths[i]].async("string");
          parsed.push(extractSlideContent(xml, i + 1));
        }
        if (!cancelled) setSlides(parsed);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not parse PowerPoint file");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bytes, fileName]);

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[var(--sl-text-muted)]">
        <AlertTriangle className="h-6 w-6 text-[var(--sl-presence-warn)]" />
        <p className="max-w-md">{error}</p>
      </div>
    );
  }

  if (slides === null) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--sl-link)]" />
        Parsing PowerPoint slides...
      </div>
    );
  }

  if (slides.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-[var(--sl-text-muted)]">
        No slides found in this presentation.
      </div>
    );
  }

  const current = slides[Math.min(active, slides.length - 1)];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-2 text-xs">
        <span className="font-medium text-[var(--sl-text-secondary)]">
          Slide {current.index} of {slides.length}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={active === 0}
            onClick={() => setActive((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-1 text-xs text-[var(--sl-text-primary)] disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <button
            type="button"
            disabled={active >= slides.length - 1}
            onClick={() => setActive((i) => Math.min(slides.length - 1, i + 1))}
            className="inline-flex items-center gap-1 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-1 text-xs text-[var(--sl-text-primary)] disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center overflow-auto p-6">
        <div className="flex min-h-[360px] w-full max-w-3xl flex-col rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-8 shadow-lg">
          <h3 className="mb-4 border-b border-[var(--sl-canvas-border)] pb-3 text-xl font-bold text-[var(--sl-text-primary)]">
            {current.title}
          </h3>
          {current.paragraphs.length > 0 ? (
            <ul className="space-y-2.5 text-sm leading-relaxed text-[var(--sl-text-secondary)]">
              {current.paragraphs.map((p, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="text-[var(--sl-link)]">•</span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs italic text-[var(--sl-text-muted)]">
              (Slide contains visual/graphic elements without extracted body text)
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto border-t border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-2">
        {slides.map((s, idx) => (
          <button
            key={s.index}
            type="button"
            onClick={() => setActive(idx)}
            className={`shrink-0 rounded-md border px-2.5 py-1 text-xs transition-colors ${
              idx === active
                ? "border-[var(--sl-link)] bg-[var(--sl-link)]/15 font-semibold text-[var(--sl-link)]"
                : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
            }`}
          >
            {s.index}. {s.title.slice(0, 22)}
          </button>
        ))}
      </div>
    </div>
  );
}
