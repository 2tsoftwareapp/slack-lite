import { describe, expect, it } from "bun:test";
import type { SlackListItem } from "@/types";
import {
  filterListItems,
  groupItemsByStatus,
  listItemFormSchema,
  nextListPriority,
  nextListStatus,
  replaceListItem,
} from "./listsStore";

const SAMPLE: SlackListItem[] = [
  {
    id: "1",
    title: "Release v0.2",
    status: "todo",
    priority: "high",
    assignee: "Alice",
    dueDate: "2026-12-30",
    completed: false,
    updatedAt: 1,
  },
  {
    id: "2",
    title: "Verify installer",
    status: "done",
    priority: "medium",
    assignee: "Bob",
    dueDate: null,
    completed: true,
    updatedAt: 2,
  },
];

describe("listsStore", () => {
  it("validates list item form inputs with Zod", () => {
    expect(
      listItemFormSchema.safeParse({
        title: "   ",
        status: "todo",
        priority: "medium",
        assignee: "",
        dueDate: "",
      }).success,
    ).toBe(false);
    expect(
      listItemFormSchema.safeParse({
        title: "Ship Slack Lists",
        status: "in_progress",
        priority: "high",
        assignee: "Alice",
        dueDate: "2026-12-31",
      }).success,
    ).toBe(true);
  });

  it("cycles status/priority and filters/groups items cleanly", () => {
    expect(nextListStatus("todo")).toBe("in_progress");
    expect(nextListStatus("done")).toBe("todo");
    expect(nextListPriority("urgent")).toBe("low");
    expect(filterListItems(SAMPLE, "alice", "all").map((i) => i.id)).toEqual(["1"]);
    expect(filterListItems(SAMPLE, "", "done").map((i) => i.id)).toEqual(["2"]);
    const grouped = groupItemsByStatus(SAMPLE);
    expect(grouped.todo.length).toBe(1);
    expect(grouped.done.length).toBe(1);
  });

  it("reconciles an optimistic creation against the latest rows", () => {
    const first = { ...SAMPLE[0], id: "local_first" };
    const second = { ...SAMPLE[1], id: "local_second" };
    const optimistic = replaceListItem(replaceListItem(SAMPLE, first.id, first), second.id, second);
    const saved = { ...first, id: "Rec1" };
    const reconciled = replaceListItem(optimistic, first.id, saved);
    expect(reconciled).toEqual([second, saved, ...SAMPLE]);
  });

  it("rolls back a failed create, update, or delete without losing another row", () => {
    const independent = { ...SAMPLE[1], id: "Rec2" };
    const created = { ...SAMPLE[0], id: "local_first" };
    const updated = { ...SAMPLE[0], status: "blocked" as const };
    const [original] = SAMPLE;
    const current = [independent, ...SAMPLE];

    expect(replaceListItem(replaceListItem(current, created.id, created), created.id)).toEqual(
      current,
    );
    expect(
      replaceListItem(replaceListItem(current, updated.id, updated), updated.id, original),
    ).toEqual(current);
    expect(
      replaceListItem(replaceListItem(current, original.id), original.id, original, 1),
    ).toEqual(current);
  });
});
