import { Bookmark, FileEdit, FileText, Home, MessageSquare, Pin } from "lucide-react";
import { cn } from "@/components/ui";

export type ChannelSubTab = "app_home" | "messages" | "canvas" | "files" | "pins" | "bookmarks";

interface ChannelSubTabsProps {
  activeTab: ChannelSubTab;
  showAppHome?: boolean;
  onSelect: (tab: ChannelSubTab) => void;
}

const TABS: ReadonlyArray<{ id: ChannelSubTab; label: string; icon: typeof MessageSquare }> = [
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "canvas", label: "Canvas", icon: FileEdit },
  { id: "files", label: "Files & links", icon: FileText },
  { id: "pins", label: "Pins", icon: Pin },
  { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
];

export function ChannelSubTabs({ activeTab, showAppHome, onSelect }: ChannelSubTabsProps) {
  const visibleTabs = showAppHome
    ? [{ id: "app_home" as const, label: "Home", icon: Home }, ...TABS]
    : TABS;

  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-4">
      {visibleTabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            data-channel-subtab={tab.id}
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
