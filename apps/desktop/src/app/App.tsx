import { Loader2 } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { TopNavBar } from "@/features/layout/TopNavBar";
import { WorkspaceRail } from "@/features/workspace/WorkspaceRail";
import { ChannelSidebar } from "@/features/channels/ChannelSidebar";
import { MessagePane } from "@/features/messages/MessagePane";
import { ThreadPanel } from "@/features/threads/ThreadPanel";
import { SearchResultsView } from "@/features/search/SearchResultsView";
import { SessionImportView } from "@/features/session-import/SessionImportView";
import { SettingsView } from "@/features/settings/SettingsView";
import { useAppLifecycle } from "./useAppLifecycle";
import { useGlobalShortcuts } from "./useGlobalShortcuts";

export function App() {
  const bootstrapped = useAppStore((s) => s.bootstrapped);
  const activePanel = useAppStore((s) => s.activePanel);
  const searchOpen = useAppStore((s) => s.searchOpen);

  useAppLifecycle();
  useGlobalShortcuts();

  if (!bootstrapped) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--sl-canvas-bg)] text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Starting SlackLite...
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--sl-canvas-bg)] text-[var(--sl-text-primary)]">
      <TopNavBar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <WorkspaceRail />

        {activePanel === "import" ? (
          <SessionImportView />
        ) : activePanel === "settings" ? (
          <SettingsView />
        ) : (
          <>
            <ChannelSidebar />
            {searchOpen ? <SearchResultsView /> : <MessagePane />}
            <ThreadPanel />
          </>
        )}
      </div>
    </div>
  );
}
