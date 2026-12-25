import { useCallback, useEffect, useState } from "react";

const COLLAPSED_PREFIX = "slacklite:sidebar-collapsed:";

function readCollapsed(workspaceId: string | null): Record<string, boolean> {
  if (!workspaceId || typeof window === "undefined") return { Apps: true };
  try {
    const raw = window.localStorage.getItem(`${COLLAPSED_PREFIX}${workspaceId}`);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : { Apps: true };
  } catch {
    return { Apps: true };
  }
}

export function useSidebarCollapsed(workspaceId: string | null) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() =>
    readCollapsed(workspaceId),
  );

  useEffect(() => {
    setCollapsed(readCollapsed(workspaceId));
  }, [workspaceId]);

  const isSectionOpen = useCallback((name: string) => !collapsed[name], [collapsed]);

  const toggleSection = useCallback(
    (name: string) => {
      setCollapsed((prev) => {
        const next = { ...prev, [name]: !prev[name] };
        if (workspaceId) {
          try {
            window.localStorage.setItem(`${COLLAPSED_PREFIX}${workspaceId}`, JSON.stringify(next));
          } catch {
            // Ignore storage errors.
          }
        }
        return next;
      });
    },
    [workspaceId],
  );

  return { isSectionOpen, toggleSection };
}
