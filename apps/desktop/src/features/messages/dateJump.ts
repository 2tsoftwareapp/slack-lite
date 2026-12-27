export type DateJumpTarget =
  { kind: "latest" } | { kind: "beginning" } | { kind: "timestamp"; unixSecs: number };

export interface DateJumpPreset {
  id: string;
  label: string;
  sublabel?: string;
  target: DateJumpTarget;
}

/** Formats a Date as local YYYY-MM-DD for `<input type="date">`. */
export function toLocalDateInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Returns local midnight (00:00:00) Unix seconds for a YYYY-MM-DD string, or null if invalid. */
export function parseLocalDateToUnixSecs(isoDate: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const d = new Date(year, month, day, 0, 0, 0, 0);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) return null;
  return Math.floor(d.getTime() / 1000);
}

/** Builds official Slack-style quick Jump-to-date presets relative to `now`. */
export function buildDateJumpPresets(now: Date = new Date()): DateJumpPreset[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const startOfYesterday = new Date(startOfToday.getTime() - 86_400_000);
  const lastWeek = new Date(startOfToday.getTime() - 7 * 86_400_000);
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate(), 0, 0, 0, 0);

  return [
    { id: "today", label: "Most recent", target: { kind: "latest" } },
    {
      id: "yesterday",
      label: "Yesterday",
      target: { kind: "timestamp", unixSecs: Math.floor(startOfYesterday.getTime() / 1000) },
    },
    {
      id: "last-week",
      label: "Last week",
      target: { kind: "timestamp", unixSecs: Math.floor(lastWeek.getTime() / 1000) },
    },
    {
      id: "last-month",
      label: "Last month",
      target: { kind: "timestamp", unixSecs: Math.floor(lastMonth.getTime() / 1000) },
    },
    { id: "beginning", label: "The very beginning", target: { kind: "beginning" } },
  ];
}

export interface CalendarCell {
  key: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
  unixSecs: number;
}

/** Builds a 6x7 (42-cell) Sunday-first calendar grid for `(year, month)` (0-indexed month). */
export function buildCalendarGrid(
  year: number,
  month: number,
  now: Date = new Date(),
): CalendarCell[] {
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0,
  ).getTime();
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = firstOfMonth.getDay();
  const cells: CalendarCell[] = [];

  for (let i = 0; i < 42; i++) {
    const d = new Date(year, month, 1 - startOffset + i, 0, 0, 0, 0);
    const ms = d.getTime();
    cells.push({
      key: toLocalDateInputValue(d),
      day: d.getDate(),
      inMonth: d.getMonth() === month,
      isToday: ms === todayStart,
      isFuture: ms > todayStart,
      unixSecs: Math.floor(ms / 1000),
    });
  }
  return cells;
}
