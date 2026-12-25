import { useState, type FormEvent } from "react";
import { Loader2, Search, X } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate, formatSlackTs } from "@/components/ui";

export function SearchPanel() {
  const { searchOpen, searchQuery, searchResults, searching, setSearchOpen, runSearch } =
    useAppStore();
  const [input, setInput] = useState(searchQuery);

  if (!searchOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(input);
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#252B34] bg-[#16191D]">
      <div className="flex items-center justify-between border-b border-[#252B34] px-4 py-3">
        <h2 className="text-xs font-semibold text-[#ECEEF0]">Search messages</h2>
        <button
          type="button"
          onClick={() => setSearchOpen(false)}
          className="rounded p-1 text-[#8A939E] hover:bg-[#22272F] hover:text-[#ECEEF0]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="border-b border-[#252B34] p-3">
        <div className="flex items-center gap-2 rounded-md border border-[#2D343E] bg-[#111315] px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 text-[#757E8A]" />
          <input
            type="text"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search Slack or local cache..."
            className="flex-1 bg-transparent text-xs text-[#ECEEF0] placeholder-[#6E7784] focus:outline-none"
          />
        </div>
      </form>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {searching ? (
          <div className="flex items-center gap-2 py-6 text-xs text-[#8A939E]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Searching...
          </div>
        ) : searchResults.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#757E8A]">
            {searchQuery ? "No matching messages." : "Enter a keyword and press Enter."}
          </p>
        ) : (
          searchResults.map((msg) => (
            <div
              key={`${msg.channelId}-${msg.ts}`}
              className="rounded-md border border-[#252B34] bg-[#1B1F24] p-2.5 text-xs"
            >
              <div className="flex items-center justify-between text-[11px] text-[#8A939E]">
                <span className="font-medium text-[#CFD5DD]">
                  {msg.userName || msg.userId || "Unknown"}
                </span>
                <span className="font-mono text-[10px]">
                  {formatSlackDate(msg.ts)} {formatSlackTs(msg.ts)}
                </span>
              </div>
              <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-[#D7DCE2]">{msg.text}</p>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
