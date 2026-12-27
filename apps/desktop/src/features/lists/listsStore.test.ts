import { describe, expect, it } from "bun:test";
import type { SlackListItem } from "@/types";
import {
  filterListItems,
  groupItemsByStatus,
  listItemFormSchema,
  nextListPriority,
  nextListStatus,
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
});
