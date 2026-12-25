import { Chrome, Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/components/ui";
import type { BrowserId, DetectedBrowser } from "@/types";

interface BrowserSelectorProps {
  browsers: DetectedBrowser[];
  selectedBrowserId: BrowserId | null;
  loading: boolean;
  onRefresh: () => void;
  onSelect: (id: BrowserId) => void;
}

export function BrowserSelector({
  browsers,
  selectedBrowserId,
  loading,
  onRefresh,
  onSelect,
}: BrowserSelectorProps) {
  return (
    <section className="rounded-lg border border-[#262C34] bg-[#191D22] p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-medium text-[#ECEEF0]">1. Select installed browser</h2>
          <p className="text-xs text-[#8A939E]">
            Chromium browsers supported in Milestone 1 (Chrome, Edge, Brave, Chromium)
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#2B313A] bg-[#14171A] px-2.5 py-1.5 text-xs text-[#CFD5DD] hover:bg-[#22272F] disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Rescan
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-[#8A939E]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Scanning Chromium browser installations...
        </div>
      ) : browsers.length === 0 ? (
        <div className="rounded-md border border-[#2A3039] bg-[#14171A] p-4 text-xs text-[#9BA3AE]">
          No supported Chromium browser profiles were detected automatically. Use the built-in Slack
          sign-in window below to connect directly.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {browsers.map((browser) => {
            const selected = browser.id === selectedBrowserId;
            return (
              <button
                key={browser.id}
                type="button"
                onClick={() => onSelect(browser.id)}
                className={cn(
                  "flex flex-col items-start gap-1 rounded-md border px-3 py-2.5 text-left transition-colors",
                  selected
                    ? "border-[#34D399]/60 bg-[#1E2B27] text-[#ECEEF0]"
                    : "border-[#2A3039] bg-[#14171A] text-[#B8C0CA] hover:border-[#3A424E]",
                )}
              >
                <div className="flex w-full items-center justify-between">
                  <Chrome className="h-4 w-4 text-[#9BA3AE]" />
                  <span className="text-[11px] text-[#8A939E]">
                    {browser.profileCount} {browser.profileCount === 1 ? "profile" : "profiles"}
                  </span>
                </div>
                <span className="text-xs font-medium">{browser.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
