import { useQuery } from "@tanstack/react-query";
import { EyeOff, Loader2, Shuffle } from "lucide-react";
import { useState } from "react";
import { searchGifs } from "@/lib/gifSearch";

interface GifShuffleCardProps {
  query: string;
  onSend: (url: string) => void;
  onCancel: () => void;
}

/** Official Slack-style ephemeral `/giphy <query>` shuffle preview card above the composer. */
export function GifShuffleCard({ query, onSend, onCancel }: GifShuffleCardProps) {
  const [index, setIndex] = useState(0);

  const gifsQuery = useQuery({
    queryKey: ["giphy-shuffle", query.trim().toLowerCase()],
    queryFn: ({ signal }) => searchGifs(query, signal),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const gifs = gifsQuery.data ?? [];
  const current = gifs.length > 0 ? gifs[index % gifs.length] : null;

  return (
    <div
      data-gif-shuffle-card="true"
      className="mb-2 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3 text-xs"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-[var(--sl-text-primary)]">giphy</span>
          <span className="rounded bg-[var(--sl-badge-bg)] px-1.5 py-0.2 text-[10px] font-semibold uppercase text-[var(--sl-text-muted)]">
            APP
          </span>
          <span className="text-[var(--sl-text-muted)]">/giphy {query || "trending"}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--sl-text-muted)]">
          <EyeOff className="h-3 w-3" />
          Only visible to you
        </span>
      </div>

      {gifsQuery.isLoading || !current ? (
        <div className="flex h-36 items-center justify-center gap-2 rounded-lg bg-[var(--sl-canvas-bg)] text-[var(--sl-text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Finding a GIF...
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)]">
          <img
            src={current.previewUrl}
            alt={current.title}
            data-gif-shuffle-img={current.id}
            className="max-h-48 w-auto max-w-full object-contain"
          />
        </div>
      )}

      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          data-gif-shuffle-send="true"
          disabled={!current}
          onClick={() => current && onSend(current.url)}
          className="rounded-md bg-[var(--sl-send-bg)] px-3 py-1 font-semibold text-[var(--sl-send-text)] hover:opacity-90 disabled:opacity-40"
        >
          Send
        </button>
        <button
          type="button"
          data-gif-shuffle-next="true"
          disabled={gifs.length <= 1}
          onClick={() => setIndex((i) => i + 1)}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-1 font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-40"
        >
          <Shuffle className="h-3 w-3" />
          Shuffle
        </button>
        <button
          type="button"
          data-gif-shuffle-cancel="true"
          onClick={onCancel}
          className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1 font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
