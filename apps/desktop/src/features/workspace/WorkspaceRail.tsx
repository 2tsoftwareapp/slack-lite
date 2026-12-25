import { Activity, Plus, Settings } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { cn, initialsFrom } from "@/components/ui";
import { formatShortcut } from "@/lib/keyboard";

export function WorkspaceRail() {
  const {
    workspaces,
    activeWorkspaceId,
    activePanel,
    metrics,
    selectWorkspace,
    setActivePanel,
  } = useAppStore();

  const rssMb = metrics?.rssMb ?? null;
  const underBudget = rssMb === null || rssMb < (metrics?.targetMb ?? 200);

  return (
    <aside className="flex h-full w-16 shrink-0 flex-col items-center justify-between border-r border-[#232830] bg-[#111315] py-3">
      <div className="flex flex-col items-center gap-2.5">
        {workspaces.map((ws, index) => {
          const isSelected = ws.id === activeWorkspaceId && activePanel === "messages";
          const digit = index < 9 ? String(index + 1) : null;
          const shortcutHint = digit
            ? ` · ${formatShortcut({ key: digit, alt: true })} / ${formatShortcut({ key: digit, ctrl: true })} / ${formatShortcut({ key: digit, mod: true })}`
            : "";
          return (
            <button
              key={ws.id}
              type="button"
              title={`${ws.name}${ws.domain ? ` (${ws.domain}.slack.com)` : ""}${shortcutHint}`}
              onClick={() => void selectWorkspace(ws.id)}
              className={cn(
                "group relative flex h-10 w-10 items-center justify-center rounded-lg text-xs font-semibold transition-all",
                isSelected
                  ? "bg-[#2E9E72] text-[#0D1411] ring-2 ring-[#6EE7B7]/60 ring-offset-2 ring-offset-[#111315]"
                  : "bg-[#1E232A] text-[#CFD5DD] hover:bg-[#2A303A]",
              )}
            >
              {ws.iconUrl ? (
                <img
                  src={ws.iconUrl}
                  alt={ws.name}
                  className="h-full w-full rounded-lg object-cover"
                />
              ) : (
                initialsFrom(ws.name)
              )}
              {digit && (
                <span className="pointer-events-none absolute -right-1 -bottom-1 flex h-4 min-w-4 items-center justify-center rounded border border-[#2B313A] bg-[#14171A] px-0.5 font-mono text-[9px] font-medium text-[#9BA3AE]">
                  {digit}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          title="Import browser session"
          onClick={() => setActivePanel("import")}
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-lg border border-dashed transition-colors",
            activePanel === "import"
              ? "border-[#34D399] bg-[#192823] text-[#6EE7B7]"
              : "border-[#323944] text-[#8A939E] hover:border-[#4B5565] hover:text-[#ECEEF0]",
          )}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-2.5">
        {rssMb !== null && (
          <button
            type="button"
            title={`Process RAM: ${rssMb.toFixed(1)} MB (target < ${metrics?.targetMb ?? 200} MB)`}
            onClick={() => setActivePanel("settings")}
            className={cn(
              "flex flex-col items-center rounded-md border px-1.5 py-1 font-mono text-[10px] leading-tight",
              underBudget
                ? "border-[#253B33] bg-[#14231E] text-[#6EE7B7]"
                : "border-[#5C4421] bg-[#291F12] text-[#FBBF24]",
            )}
          >
            <Activity className="mb-0.5 h-3 w-3" />
            <span>{Math.round(rssMb)}M</span>
          </button>
        )}

        <button
          type="button"
          title="Diagnostics & settings"
          onClick={() => setActivePanel(activePanel === "settings" ? "messages" : "settings")}
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-lg transition-colors",
            activePanel === "settings"
              ? "bg-[#252B34] text-[#ECEEF0]"
              : "text-[#8A939E] hover:bg-[#1C2026] hover:text-[#ECEEF0]",
          )}
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}
