import { AlertTriangle, Loader2 } from "lucide-react";
import mammoth from "mammoth";
import { useEffect, useState } from "react";

interface DocxPreviewProps {
  bytes: Uint8Array;
  fileName: string;
}

export function DocxPreview({ bytes, fileName }: DocxPreviewProps) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setHtml(null);
    setError(null);

    const ext = fileName.split(".").pop()?.toLowerCase();
    if (ext !== "docx") {
      setError(
        `Inline preview supports .docx Word documents (this file is .${ext ?? "doc"}). Download to open locally.`,
      );
      return;
    }

    const arrayBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    void mammoth
      .convertToHtml({ arrayBuffer })
      .then((res) => {
        if (!cancelled) setHtml(res.value);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not parse Word document");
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

  if (html === null) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--sl-link)]" />
        Rendering Word document...
      </div>
    );
  }

  const styledDoc = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.6;color:#1f2328;padding:32px 40px;max-width:820px;margin:0 auto;background:#fff;}
    h1,h2,h3,h4{color:#111827;margin-top:1.25em;margin-bottom:.5em;}
    table{border-collapse:collapse;width:100%;margin:12px 0;}
    th,td{border:1px solid #d0d7de;padding:6px 10px;text-align:left;}
    th{background:#f6f8fa;font-weight:600;}
    img{max-width:100%;height:auto;}
    ul,ol{padding-left:24px;}
  </style></head><body>${html}</body></html>`;

  return (
    <iframe
      title={fileName}
      srcDoc={styledDoc}
      sandbox=""
      className="h-full w-full border-0 bg-white"
    />
  );
}
