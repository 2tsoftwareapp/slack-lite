import { useForm } from "@tanstack/react-form";
import {
  ArrowLeft,
  Bell,
  Building2,
  MonitorCog,
  Palette,
  Search,
  Smile,
  Sparkles,
} from "lucide-react";
import { useId, useRef, useSyncExternalStore } from "react";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import {
  filterSettingsSections,
  type SettingsSectionId,
  settingsSections,
} from "./settingsSections";

const icons = {
  appearance: Palette,
  notifications: Bell,
  messages: Smile,
  ai: Sparkles,
  workspaces: Building2,
  system: MonitorCog,
};

const desktopQuery = "(min-width: 960px)";

function subscribeToWidth(onChange: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isDesktop() {
  return window.matchMedia(desktopQuery).matches;
}

interface SettingsTabsProps {
  activeSection: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
}

export function SettingsNav({
  activeSection,
  onSelect,
  onBack,
}: SettingsTabsProps & { onBack?: () => void }) {
  const headingId = useId();
  const tabListRef = useRef<HTMLDivElement>(null);
  const isVertical = useSyncExternalStore(subscribeToWidth, isDesktop, () => true);

  function activateTab(id: SettingsSectionId) {
    onSelect(id);
    tabListRef.current?.querySelector<HTMLButtonElement>(`#settings-tab-${id}`)?.focus();
  }

  const filter = useForm({
    defaultValues: { query: "" },
    onSubmit: ({ value }) => {
      const matches = filterSettingsSections(value.query);
      const target = matches.find(({ id }) => id === activeSection) ?? matches[0];
      if (target) activateTab(target.id);
    },
  });

  function moveTab(step: number) {
    const matches = filterSettingsSections(filter.state.values.query);
    if (!matches.length) return;
    const focusedTab = document.activeElement?.id;
    const current = matches.findIndex(({ id }) => `settings-tab-${id}` === focusedTab);
    const index = (current + step + matches.length) % matches.length;
    activateTab(matches[index].id);
  }

  function moveToEdge(last: boolean) {
    const matches = filterSettingsSections(filter.state.values.query);
    const section = last ? matches.at(-1) : matches[0];
    if (section) activateTab(section.id);
  }

  useKeyBindings(
    [
      { key: KEYS.ARROW_UP, handler: () => moveTab(-1), stopPropagation: true },
      { key: KEYS.ARROW_DOWN, handler: () => moveTab(1), stopPropagation: true },
      {
        key: KEYS.ARROW_LEFT,
        handler: () => moveTab(-1),
        enabled: !isVertical,
        stopPropagation: true,
      },
      {
        key: KEYS.ARROW_RIGHT,
        handler: () => moveTab(1),
        enabled: !isVertical,
        stopPropagation: true,
      },
      { key: "Home", handler: () => moveToEdge(false), stopPropagation: true },
      { key: "End", handler: () => moveToEdge(true), stopPropagation: true },
    ],
    { targetRef: tabListRef },
  );

  return (
    <aside className="shrink-0 border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3 min-[960px]:w-60 min-[960px]:overflow-y-auto min-[960px]:border-r min-[960px]:border-b-0 min-[960px]:py-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-[960px]:flex-col min-[960px]:items-start">
        <h1
          id={headingId}
          className="text-lg font-semibold tracking-tight text-[var(--sl-text-primary)]"
        >
          Preferences
        </h1>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] focus-visible:outline-2 focus-visible:outline-[var(--sl-link)]"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Back to messages
          </button>
        )}
      </div>

      <form
        className="relative mb-3"
        onSubmit={(event) => {
          event.preventDefault();
          void filter.handleSubmit();
        }}
      >
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--sl-text-muted)]"
        />
        <filter.Field name="query">
          {(field) => (
            <input
              type="search"
              aria-label="Filter settings"
              placeholder="Filter settings..."
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
              className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1.5 pr-2 pl-8 text-sm text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-1 focus:outline-[var(--sl-link)]"
            />
          )}
        </filter.Field>
      </form>

      <filter.Subscribe selector={(state) => state.values.query}>
        {(query) => {
          const matches = filterSettingsSections(query);
          const tabStop = matches.find(({ id }) => id === activeSection) ?? matches[0];

          return (
            <>
              <div
                ref={tabListRef}
                role="tablist"
                aria-labelledby={headingId}
                aria-orientation={isVertical ? "vertical" : "horizontal"}
                hidden={!tabStop}
                className="flex flex-wrap gap-1 min-[960px]:flex-col"
              >
                {settingsSections.map(({ id, title }) => {
                  const Icon = icons[id];
                  return (
                    <button
                      key={id}
                      id={`settings-tab-${id}`}
                      type="button"
                      role="tab"
                      aria-selected={id === activeSection}
                      aria-controls={`settings-panel-${id}`}
                      tabIndex={id === tabStop?.id ? 0 : -1}
                      hidden={!matches.some((section) => section.id === id)}
                      onClick={() => onSelect(id)}
                      className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--sl-link)] aria-selected:bg-[var(--sl-sidebar-active-bg)] aria-selected:text-[var(--sl-sidebar-active-text)]"
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      {title}
                    </button>
                  );
                })}
              </div>
              {!tabStop && (
                <p role="status" className="px-2.5 py-1.5 text-sm text-[var(--sl-text-muted)]">
                  No matching settings.
                </p>
              )}
            </>
          );
        }}
      </filter.Subscribe>
    </aside>
  );
}
