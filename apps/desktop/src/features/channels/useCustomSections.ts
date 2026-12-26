import { useCallback, useEffect, useState } from "react";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { SidebarSectionInfo } from "@/types";

export type SidebarSortMode = "alphabetical" | "recent" | "priority";

const SORT_CYCLE: SidebarSortMode[] = ["alphabetical", "recent", "priority"];

function loadSortMode(workspaceId: string | null): SidebarSortMode {
  if (!workspaceId) return "alphabetical";
  try {
    const raw = localStorage.getItem(`slacklite:sidebar-sort:${workspaceId}`);
    if (raw === "recent" || raw === "priority" || raw === "alphabetical") return raw;
  } catch {
    // Ignore storage errors.
  }
  return "alphabetical";
}

/** Manages Slack custom sidebar sections (CRUD, drag-and-drop move) and channel sort mode. */
export function useCustomSections(workspaceId: string | null) {
  const [sections, setSections] = useState<SidebarSectionInfo[]>([]);
  const [sortMode, setSortMode] = useState<SidebarSortMode>(() => loadSortMode(workspaceId));

  useEffect(() => {
    setSortMode(loadSortMode(workspaceId));
    if (!workspaceId) {
      setSections([]);
      return;
    }
    let cancelled = false;
    void tauriApi
      .listSidebarSections(workspaceId)
      .then((list) => {
        if (!cancelled) setSections(list);
      })
      .catch(() => {
        if (!cancelled) setSections([]);
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const cycleSortMode = useCallback(() => {
    setSortMode((prev) => {
      const next = SORT_CYCLE[(SORT_CYCLE.indexOf(prev) + 1) % SORT_CYCLE.length];
      if (workspaceId) {
        try {
          localStorage.setItem(`slacklite:sidebar-sort:${workspaceId}`, next);
        } catch {
          // Ignore storage errors.
        }
      }
      return next;
    });
  }, [workspaceId]);

  const createSection = useCallback(
    async (name: string) => {
      if (!workspaceId) return;
      const created = await tauriApi.createSidebarSection(workspaceId, name);
      setSections((prev) => [...prev, created]);
    },
    [workspaceId],
  );

  const renameSection = useCallback(
    async (section: SidebarSectionInfo, newName: string) => {
      if (!workspaceId) return;
      const updated = await tauriApi.renameSidebarSection(
        workspaceId,
        section.id,
        section.name,
        newName,
      );
      setSections((prev) =>
        prev.map((s) => (s.id === section.id ? { ...s, name: updated.name } : s)),
      );
      useAppStore.setState((state) => ({
        conversations: state.conversations.map((c) =>
          c.sectionName === section.name ? { ...c, sectionName: updated.name } : c,
        ),
      }));
    },
    [workspaceId],
  );

  const deleteSection = useCallback(
    async (section: SidebarSectionInfo) => {
      if (!workspaceId) return;
      await tauriApi.deleteSidebarSection(workspaceId, section.id, section.name);
      setSections((prev) => prev.filter((s) => s.id !== section.id));
      useAppStore.setState((state) => ({
        conversations: state.conversations.map((c) =>
          c.sectionName === section.name ? { ...c, sectionName: null } : c,
        ),
      }));
    },
    [workspaceId],
  );

  const moveChannelToSection = useCallback(
    async (channelId: string, target: SidebarSectionInfo | null) => {
      if (!workspaceId) return;
      const prevSection =
        useAppStore.getState().conversations.find((c) => c.id === channelId)?.sectionName ?? null;
      const nextName = target?.name ?? null;
      if (prevSection === nextName) return;

      useAppStore.setState((state) => ({
        conversations: state.conversations.map((c) =>
          c.id === channelId ? { ...c, sectionName: nextName } : c,
        ),
      }));
      try {
        await tauriApi.moveChannelToSection(workspaceId, channelId, target?.id ?? null, nextName);
      } catch {
        useAppStore.setState((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === channelId ? { ...c, sectionName: prevSection } : c,
          ),
        }));
      }
    },
    [workspaceId],
  );

  return {
    sections,
    sortMode,
    cycleSortMode,
    createSection,
    renameSection,
    deleteSection,
    moveChannelToSection,
  };
}
