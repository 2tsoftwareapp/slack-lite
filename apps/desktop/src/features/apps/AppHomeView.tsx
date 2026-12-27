import { useQuery } from "@tanstack/react-query";
import { Home, Loader2, RefreshCw } from "lucide-react";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import { AppViewBlockList } from "./AppViewBlockList";

interface AppHomeViewProps {
  workspaceId: string;
  channelId: string;
  botUserId: string;
  appName: string;
}

/** Renders a Slack App's Home tab surface (`apps.views.get`) inside a bot DM. */
export function AppHomeView({ workspaceId, channelId, botUserId, appName }: AppHomeViewProps) {
  const homeQuery = useQuery({
    queryKey: queryKeys.appHome(workspaceId, botUserId),
    queryFn: () => tauriApi.getAppHomeView(workspaceId, botUserId),
    enabled: Boolean(workspaceId && botUserId),
    staleTime: 60_000,
    retry: false,
  });

  if (homeQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading {appName} Home…
      </div>
    );
  }

  const surface = homeQuery.data;
  if (!surface || surface.blocks.length === 0) {
    return (
      <div
        data-app-home-empty="true"
        className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-16 text-center"
      >
        <Home className="h-7 w-7 text-[var(--sl-text-muted)]" />
        <p className="text-sm font-semibold text-[var(--sl-text-primary)]">{appName}</p>
        <p className="max-w-sm text-xs text-[var(--sl-text-muted)]">
          This app hasn&apos;t published an interactive Home tab view yet. Switch to{" "}
          <strong>Messages</strong> to chat with it.
        </p>
      </div>
    );
  }

  return (
    <div data-app-home-view="true" className="flex-1 overflow-y-auto px-6 py-5">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] pb-3">
          <div className="flex items-center gap-2">
            <Home className="h-4 w-4 text-[var(--sl-link)]" />
            <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">{surface.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => void homeQuery.refetch()}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <RefreshCw className={homeQuery.isFetching ? "h-3 w-3 animate-spin" : "h-3 w-3"} />
            Refresh
          </button>
        </div>

        <AppViewBlockList
          workspaceId={workspaceId}
          channelId={channelId}
          viewId={surface.viewId}
          blocks={surface.blocks}
        />
      </div>
    </div>
  );
}
