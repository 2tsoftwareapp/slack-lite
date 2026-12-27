import { describe, expect, test } from "bun:test";
import { computeSnoozeMinutes, type DndSchedule, isDndScheduleQuietNow } from "./dndSchedule";

describe("dndSchedule", () => {
  test("computes snooze durations including Until tomorrow at 9:00 AM", () => {
    const wed2pm = new Date(2026, 11, 23, 14, 0, 0);
    expect(computeSnoozeMinutes("30m", wed2pm)).toBe(30);
    expect(computeSnoozeMinutes("1h", wed2pm)).toBe(60);
    expect(computeSnoozeMinutes("2h", wed2pm)).toBe(120);
    expect(computeSnoozeMinutes("tomorrow", wed2pm)).toBe(19 * 60);
  });

  test("evaluates recurring working-hours quiet periods accurately", () => {
    const schedule: DndSchedule = {
      enabled: true,
      days: [1, 2, 3, 4, 5],
      startTime: "09:00",
      endTime: "18:00",
    };
    expect(isDndScheduleQuietNow(schedule, new Date(2026, 11, 23, 10, 30))).toBe(false); // Wed 10:30
    expect(isDndScheduleQuietNow(schedule, new Date(2026, 11, 23, 19, 0))).toBe(true); // Wed 19:00
    expect(isDndScheduleQuietNow(schedule, new Date(2026, 11, 27, 12, 0))).toBe(true); // Sun 12:00
    expect(
      isDndScheduleQuietNow({ ...schedule, enabled: false }, new Date(2026, 11, 27, 12, 0)),
    ).toBe(false);
  });
});
