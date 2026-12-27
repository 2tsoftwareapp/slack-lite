import { Activity, useState } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { SettingsNav } from "./SettingsNav";
import { SettingsSectionPane } from "./SettingsSectionPane";
import {
  resolveSettingsSection,
  type SettingsSectionId,
  settingsSections,
} from "./settingsSections";

const SECTION_KEY = "slacklite:settings:section";

function loadSection(): SettingsSectionId {
  try {
    return resolveSettingsSection(window.localStorage.getItem(SECTION_KEY));
  } catch {
    return resolveSettingsSection(null);
  }
}

export function SettingsView() {
  const hasWorkspaces = useAppStore((state) => state.workspaces.length > 0);
  const setActivePanel = useAppStore((state) => state.setActivePanel);
  const [navigation, setNavigation] = useState(() => {
    const active = loadSection();
    return { active, visited: new Set([active]) };
  });

  function selectSection(id: SettingsSectionId) {
    if (id === navigation.active) return;

    setNavigation(({ visited }) => ({ active: id, visited: new Set([...visited, id]) }));
    try {
      window.localStorage.setItem(SECTION_KEY, id);
    } catch {
      // The current session can still navigate with storage disabled.
    }
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--sl-canvas-bg)] min-[960px]:flex-row">
      <SettingsNav
        activeSection={navigation.active}
        onSelect={selectSection}
        onBack={hasWorkspaces ? () => setActivePanel("messages") : undefined}
      />
      {settingsSections.map((section) => (
        <Activity key={section.id} mode={section.id === navigation.active ? "visible" : "hidden"}>
          <SettingsSectionPane section={section} visited={navigation.visited.has(section.id)} />
        </Activity>
      ))}
    </div>
  );
}
