import { useMemo } from "react";
import { highlightSegments } from "@/lib/searchHits";

interface HighlightedTextProps {
  text: string;
  tokens: string[];
}

/** Renders plain text with every query match wrapped in `<mark class="sl-mark">`. */
export function HighlightedText({ text, tokens }: HighlightedTextProps) {
  const segments = useMemo(() => highlightSegments(text, tokens), [text, tokens]);
  return (
    <>
      {segments.map((seg, i) =>
        seg.match ? (
          <mark key={i} className="sl-mark">
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}
