import { Loader2 } from "lucide-react";
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useEffect, useMemo, useRef, useState } from "react";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { PdfToolbar } from "./PdfToolbar";
import { clampPdfPage, findPdfTextMatches, rotatePdfDegrees, stepPdfZoom } from "./pdfViewerUtils";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfPreviewProps {
  bytes: Uint8Array;
  blobUrl: string | null;
  fileName: string;
}

/** Lazy-loaded PDF.js viewer with page jump, zoom, rotation, and in-PDF full-text search. */
export function PdfPreview({ bytes, blobUrl, fileName }: PdfPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [docState, setDocState] = useState<{
    doc: PDFDocumentProxy | null;
    numPages: number;
    pageTexts: string[];
    loading: boolean;
    fallbackIframe: boolean;
  }>({ doc: null, numPages: 1, pageTexts: [], loading: true, fallbackIframe: false });

  const [view, setView] = useState<{
    page: number;
    zoom: number;
    rotation: number;
    searchQuery: string;
    matchIdx: number;
  }>({ page: 1, zoom: 1, rotation: 0, searchQuery: "", matchIdx: 0 });

  useEffect(() => {
    let cancelled = false;
    let loadingTask: ReturnType<typeof getDocument> | null = null;
    setDocState({ doc: null, numPages: 1, pageTexts: [], loading: true, fallbackIframe: false });
    setView({ page: 1, zoom: 1, rotation: 0, searchQuery: "", matchIdx: 0 });

    const loadPdf = async () => {
      try {
        const task = getDocument({ data: bytes.slice() });
        loadingTask = task;
        const doc = await task.promise;
        if (cancelled) {
          void task.destroy();
          return;
        }
        const pageTexts: string[] = [];
        for (let p = 1; p <= doc.numPages; p += 1) {
          const pdfPage = await doc.getPage(p);
          const content = await pdfPage.getTextContent();
          const line = content.items.map((it) => ("str" in it ? it.str : "")).join(" ");
          pageTexts.push(line);
        }
        if (!cancelled) {
          setDocState({
            doc,
            numPages: doc.numPages,
            pageTexts,
            loading: false,
            fallbackIframe: false,
          });
        }
      } catch {
        if (!cancelled) {
          setDocState({
            doc: null,
            numPages: 1,
            pageTexts: [],
            loading: false,
            fallbackIframe: true,
          });
        }
      }
    };

    void loadPdf();
    return () => {
      cancelled = true;
      if (loadingTask) void loadingTask.destroy();
    };
  }, [bytes]);

  useEffect(() => {
    const doc = docState.doc;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    const renderPage = async () => {
      try {
        const pdfPage = await doc.getPage(clampPdfPage(view.page, doc.numPages));
        if (cancelled) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = pdfPage.getViewport({ scale: view.zoom, rotation: view.rotation });
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const task = pdfPage.render({ canvasContext: ctx, canvas, viewport });
        renderTask = task;
        await task.promise;
      } catch {
        // Ignore cancelled render tasks when user rapidly zooms or flips pages.
      }
    };

    void renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [docState.doc, view.page, view.zoom, view.rotation]);

  const matches = useMemo(
    () => findPdfTextMatches(docState.pageTexts, view.searchQuery),
    [docState.pageTexts, view.searchQuery],
  );

  const handleSearchChange = (q: string) => {
    const nextMatches = findPdfTextMatches(docState.pageTexts, q);
    setView((p) => ({
      ...p,
      searchQuery: q,
      matchIdx: 0,
      page: nextMatches.length > 0 ? nextMatches[0].page : p.page,
    }));
  };

  const stepMatch = (delta: 1 | -1) => {
    if (matches.length === 0) return;
    const nextIdx = (view.matchIdx + delta + matches.length) % matches.length;
    setView((p) => ({ ...p, matchIdx: nextIdx, page: matches[nextIdx].page }));
  };

  useKeyBindings([
    { key: "=", handler: () => setView((p) => ({ ...p, zoom: stepPdfZoom(p.zoom, 1) })) },
    { key: "-", handler: () => setView((p) => ({ ...p, zoom: stepPdfZoom(p.zoom, -1) })) },
    {
      key: "r",
      handler: () => setView((p) => ({ ...p, rotation: rotatePdfDegrees(p.rotation, 90) })),
    },
  ]);

  if (docState.fallbackIframe && blobUrl) {
    return <iframe src={blobUrl} title={fileName} className="h-full w-full border-0" />;
  }

  const activeMatch = matches[view.matchIdx] ?? null;

  return (
    <div
      data-pdf-viewer="true"
      data-pdf-page={view.page}
      data-pdf-zoom={`${Math.round(view.zoom * 100)}%`}
      data-pdf-rotation={`${view.rotation}°`}
      className="flex h-full flex-col overflow-hidden bg-[var(--sl-canvas-bg)]"
    >
      <PdfToolbar
        page={view.page}
        numPages={docState.numPages}
        zoom={view.zoom}
        rotation={view.rotation}
        searchQuery={view.searchQuery}
        matchCount={matches.length}
        activeMatchIndex={view.matchIdx}
        onGoToPage={(p) =>
          setView((prev) => ({ ...prev, page: clampPdfPage(p, docState.numPages) }))
        }
        onZoomIn={() => setView((p) => ({ ...p, zoom: stepPdfZoom(p.zoom, 1) }))}
        onZoomOut={() => setView((p) => ({ ...p, zoom: stepPdfZoom(p.zoom, -1) }))}
        onResetZoom={() => setView((p) => ({ ...p, zoom: 1 }))}
        onRotateLeft={() => setView((p) => ({ ...p, rotation: rotatePdfDegrees(p.rotation, -90) }))}
        onRotateRight={() => setView((p) => ({ ...p, rotation: rotatePdfDegrees(p.rotation, 90) }))}
        onSearchChange={handleSearchChange}
        onPrevMatch={() => stepMatch(-1)}
        onNextMatch={() => stepMatch(1)}
      />

      {activeMatch && (
        <div
          data-pdf-match-banner="true"
          className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]/70 px-4 py-1 text-[11px] text-[var(--sl-text-secondary)]"
        >
          <span className="truncate">
            Page {activeMatch.page} ({activeMatch.count}{" "}
            {activeMatch.count === 1 ? "match" : "matches"}):{" "}
            <strong className="font-medium text-[var(--sl-text-primary)]">
              {activeMatch.snippet}
            </strong>
          </span>
        </div>
      )}

      <div className="flex flex-1 items-start justify-center overflow-auto p-6">
        {docState.loading ? (
          <div className="flex items-center gap-2 py-12 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--sl-link)]" />
            Rendering PDF...
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            data-pdf-canvas="true"
            className="rounded shadow-xl ring-1 ring-[var(--sl-canvas-border)]"
          />
        )}
      </div>
    </div>
  );
}
