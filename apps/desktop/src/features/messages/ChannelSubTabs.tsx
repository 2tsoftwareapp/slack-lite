import { Bookmark, FileText, MessageSquare, Pin } from "lucide-react";
import { cn } from "@/components/ui";

export type ChannelSubTab = "messages" | "files" | "pins" | "bookmarks";

interface ChannelSubTabsProps {
  activeTab: ChannelSubTab;
  onSelect: (tab: ChannelSubTab) => void;
}

const TABS: ReadonlyArray<{ id: ChannelSubTab; label: string; icon: typeof MessageSquare }> = [
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "files", label: "Files & links", icon: FileText },
  { id: "pins", label: "Pins", icon: Pin },
  { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
];

export function ChannelSubTabs({ activeTab, onSelect }: ChannelSubTabsProps) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-4">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelect(tab.id)}
            className={cn(
              "relative inline-flex h-full items-center gap-1.5 px-2.5 text-xs font-medium transition-colors",
              active
                ? "text-[var(--sl-text-primary)]"
                : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
            {active && (
              <span className="absolute inset-x-1 bottom-0 h-0.5 rounded-t bg-[var(--sl-link)]" />
            )}
          </button>
        );
      })}
    </div>
  );
}
