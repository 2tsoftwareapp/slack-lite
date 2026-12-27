export type DndSnoozePresetId = "30m" | "1h" | "2h" | "tomorrow";

export const DND_SNOOZE_PRESETS: ReadonlyArray<{ id: DndSnoozePresetId; label: string }> = [
  { id: "30m", label: "30 min" },
  { id: "1h", label: "1 hour" },
  { id: "2h", label: "2 hours" },
  { id: "tomorrow", label: "Until tomorrow" },
];

export const WEEKDAY_OPTIONS: ReadonlyArray<{ day: number; label: string }> = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
];

export interface DndSchedule {
  enabled: boolean;
  /** Days of week (0=Sun..6=Sat) when notifications are allowed. */
  days: number[];
  /** Start of working hours in 24h HH:MM format (e.g. "09:00"). */
  startTime: string;
  /** End of working hours in 24h HH:MM format (e.g. "18:00"). */
  endTime: string;
}

const DND_SCHEDULE_KEY = "slacklite:dnd-schedule";

export const DEFAULT_DND_SCHEDULE: DndSchedule = {
  enabled: false,
  days: [1, 2, 3, 4, 5],
  startTime: "09:00",
  endTime: "18:00",
};

export function loadDndSchedule(): DndSchedule {
  if (typeof window === "undefined") return DEFAULT_DND_SCHEDULE;
  try {
    const raw = window.localStorage.getItem(DND_SCHEDULE_KEY);
    if (!raw) return DEFAULT_DND_SCHEDULE;
    const parsed = JSON.parse(raw) as Partial<DndSchedule>;
    return {
      enabled: Boolean(parsed.enabled),
      days: Array.isArray(parsed.days)
        ? parsed.days.filter((d): d is number => typeof d === "number" && d >= 0 && d <= 6)
        : DEFAULT_DND_SCHEDULE.days,
      startTime:
        typeof parsed.startTime === "string" && /^\d{2}:\d{2}$/.test(parsed.startTime)
          ? parsed.startTime
          : DEFAULT_DND_SCHEDULE.startTime,
      endTime:
        typeof parsed.endTime === "string" && /^\d{2}:\d{2}$/.test(parsed.endTime)
          ? parsed.endTime
          : DEFAULT_DND_SCHEDULE.endTime,
    };
  } catch {
    return DEFAULT_DND_SCHEDULE;
  }
}

export function saveDndSchedule(schedule: DndSchedule): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DND_SCHEDULE_KEY, JSON.stringify(schedule));
  } catch {
    // Ignore storage errors.
  }
}

export function computeSnoozeMinutes(preset: DndSnoozePresetId, now = new Date()): number {
  switch (preset) {
    case "30m":
      return 30;
    case "1h":
      return 60;
    case "2h":
      return 120;
    case "tomorrow": {
      const target = new Date(now);
      target.setDate(target.getDate() + 1);
      target.setHours(9, 0, 0, 0);
      return Math.max(15, Math.round((target.getTime() - now.getTime()) / 60_000));
    }
  }
}

function parseHhMmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((n) => Number.parseInt(n, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

/** True when recurring working-hours DND schedule is enabled and `now` is outside allowed hours. */
export function isDndScheduleQuietNow(schedule: DndSchedule, now = new Date()): boolean {
  if (!schedule.enabled) return false;
  if (!schedule.days.includes(now.getDay())) return true;
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const startMins = parseHhMmToMinutes(schedule.startTime);
  const endMins = parseHhMmToMinutes(schedule.endTime);
  if (startMins === endMins) return false;
  if (startMins < endMins) {
    return nowMins < startMins || nowMins >= endMins;
  }
  // Overnight working shift (e.g., 22:00 -> 06:00)
  return nowMins >= endMins && nowMins < startMins;
}

export function formatSnoozeUntil(snoozeEndtimeSecs: number | null | undefined): string | null {
  if (!snoozeEndtimeSecs || snoozeEndtimeSecs <= Math.floor(Date.now() / 1000)) return null;
  const dt = new Date(snoozeEndtimeSecs * 1000);
  const timeStr = dt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `Paused until ${timeStr}`;
}
