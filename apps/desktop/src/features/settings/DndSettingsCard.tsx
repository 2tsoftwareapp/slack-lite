import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, BellRing, Clock, Loader2 } from "lucide-react";
import { useState } from "react";
import {
  computeSnoozeMinutes,
  DND_SNOOZE_PRESETS,
  type DndSchedule,
  type DndSnoozePresetId,
  formatSnoozeUntil,
  isDndScheduleQuietNow,
  loadDndSchedule,
  saveDndSchedule,
  WEEKDAY_OPTIONS,
} from "@/lib/dndSchedule";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

/** Do Not Disturb controls: quick Slack snooze presets + recurring working-hours schedule. */
export function DndSettingsCard() {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const ownUserId = useAppStore(
    (s) => s.workspaces.find((w) => w.id === s.activeWorkspaceId)?.userId ?? null,
  );
  const qc = useQueryClient();
  const [schedule, setSchedule] = useState<DndSchedule>(() => loadDndSchedule());

  const dndQuery = useQuery({
    queryKey: queryKeys.userDnd(activeWorkspaceId ?? "", ownUserId ?? ""),
    queryFn: () => tauriApi.getUserDnd(activeWorkspaceId!, ownUserId!),
    enabled: Boolean(activeWorkspaceId && ownUserId),
    staleTime: 30_000,
    retry: false,
  });

  const dndMutation = useMutation({
    mutationFn: (numMinutes: number) => tauriApi.setUserDnd(activeWorkspaceId!, numMinutes),
    onSuccess: () => {
      if (activeWorkspaceId && ownUserId) {
        void qc.invalidateQueries({ queryKey: queryKeys.userDnd(activeWorkspaceId, ownUserId) });
      }
    },
  });

  const updateSchedule = (next: DndSchedule) => {
    setSchedule(next);
    saveDndSchedule(next);
  };

  const toggleDay = (day: number) => {
    const exists = schedule.days.includes(day);
    const days = exists ? schedule.days.filter((d) => d !== day) : [...schedule.days, day];
    updateSchedule({ ...schedule, days });
  };

  const snoozeText = formatSnoozeUntil(dndQuery.data?.snoozeEndtime);
  const isSnoozed = Boolean(dndQuery.data?.snoozeEnabled && snoozeText);
  const inQuietHours = isDndScheduleQuietNow(schedule);

  return (
    <div
      data-dnd-controls="true"
      className="mt-4 space-y-3 border-t border-[var(--sl-canvas-border)] pt-4 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellOff className="h-4 w-4 text-[var(--sl-presence-warn)]" />
          <div>
            <h3 className="text-xs font-semibold text-[var(--sl-text-primary)]">
              Do Not Disturb (DND)
            </h3>
            <p data-dnd-status-text="true" className="text-[11px] text-[var(--sl-text-muted)]">
              {isSnoozed
                ? snoozeText
                : inQuietHours
                  ? "Paused by working-hours schedule"
                  : "Notifications active"}
            </p>
          </div>
        </div>

        {isSnoozed && activeWorkspaceId && (
          <button
            type="button"
            data-dnd-resume-btn="true"
            disabled={dndMutation.isPending}
            onClick={() => dndMutation.mutate(0)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
          >
            {dndMutation.isPending ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <BellRing className="h-3 w-3 text-[var(--sl-presence-online)]" />
            )}
            Resume notifications
          </button>
        )}
      </div>

      {activeWorkspaceId && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-[var(--sl-text-muted)]">Pause for:</span>
          {DND_SNOOZE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-dnd-preset={preset.id}
              disabled={dndMutation.isPending}
              onClick={() =>
                dndMutation.mutate(computeSnoozeMinutes(preset.id as DndSnoozePresetId))
              }
              className="rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--sl-text-secondary)] hover:border-[var(--sl-link)] hover:text-[var(--sl-text-primary)] disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {dndMutation.error instanceof Error && (
        <p className="text-[11px] text-[var(--sl-danger-text)]">{dndMutation.error.message}</p>
      )}

      <div className="space-y-2.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
            <span className="font-medium text-[var(--sl-text-primary)]">
              Working-hours notification schedule
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={schedule.enabled}
            data-dnd-schedule-toggle="true"
            onClick={() => updateSchedule({ ...schedule, enabled: !schedule.enabled })}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              schedule.enabled ? "bg-[var(--sl-accent)]" : "bg-[var(--sl-badge-bg)]"
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                schedule.enabled ? "translate-x-4.5" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {schedule.enabled && (
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap gap-1">
              {WEEKDAY_OPTIONS.map(({ day, label }) => {
                const active = schedule.days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    data-dnd-day={day}
                    aria-pressed={active}
                    onClick={() => toggleDay(day)}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      active
                        ? "bg-[var(--sl-accent)] text-white"
                        : "border border-[var(--sl-canvas-border)] text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--sl-text-secondary)]">
              <span>Allow notifications from</span>
              <input
                type="time"
                data-dnd-start="true"
                value={schedule.startTime}
                onChange={(e) => updateSchedule({ ...schedule, startTime: e.target.value })}
                className="rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--sl-text-primary)]"
              />
              <span>to</span>
              <input
                type="time"
                data-dnd-end="true"
                value={schedule.endTime}
                onChange={(e) => updateSchedule({ ...schedule, endTime: e.target.value })}
                className="rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--sl-text-primary)]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
