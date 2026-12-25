import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { tauriApi } from "@/services/tauri";
import { WorkspaceRail } from "@/features/workspace/WorkspaceRail";
import { ChannelSidebar } from "@/features/channels/ChannelSidebar";
import { MessagePane } from "@/features/messages/MessagePane";
import { ThreadPanel } from "@/features/threads/ThreadPanel";
import { SearchPanel } from "@/features/search/SearchPanel";
import { SessionImportView } from "@/features/session-import/SessionImportView";
import { SettingsView } from "@/features/settings/SettingsView";

export function App() {
  const {
    bootstrapped,
    activePanel,
    bootstrap,
    handleWebviewImported,
    handleWebviewEnded,
    refreshMetrics,
  } = useAppStore();

  useEffect(() => {
    void bootstrap();

    const cleanups: Array<() => void> = [];
    void tauriApi
      .onWebviewSessionImported((result) => {
        void handleWebviewImported(result);
      })
      .then((fn) => cleanups.push(fn))
      .catch(() => {});

    void tauriApi
      .onWebviewLoginCancelled(() => handleWebviewEnded(false))
      .then((fn) => cleanups.push(fn))
      .catch(() => {});

    void tauriApi
      .onWebviewLoginTimeout(() => handleWebviewEnded(true))
      .then((fn) => cleanups.push(fn))
      .catch(() => {});

    const interval = window.setInterval(() => {
      void refreshMetrics();
    }, 15_000);

    return () => {
      window.clearInterval(interval);
      for (const unlisten of cleanups) {
        unlisten();
      }
    };
  }, [bootstrap, handleWebviewEnded, handleWebviewImported, refreshMetrics]);

  if (!bootstrapped) {
    return (
      <div className="flex h-full items-center justify-center bg-[#111315] text-xs text-[#8A939E]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Starting SlackLite...
      </div>
    );
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#111315] text-[#ECEEF0]">
      <WorkspaceRail />

      {activePanel === "import" ? (
        <SessionImportView />
      ) : activePanel === "settings" ? (
        <SettingsView />
      ) : (
        <>
          <ChannelSidebar />
          <MessagePane />
          <ThreadPanel />
          <SearchPanel />
        </>
      )}
    </div>
  );
}
