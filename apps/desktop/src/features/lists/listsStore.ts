import { z } from "zod";
import type { SlackListBoard, SlackListItem, SlackListPriority, SlackListStatus } from "@/types";

const LISTS_STORAGE_PREFIX = "slacklite:lists:";

export const LIST_STATUSES: ReadonlyArray<{ id: SlackListStatus; label: string }> = [
  { id: "todo", label: "To Do" },
  { id: "in_progress", label: "In Progress" },
  { id: "blocked", label: "Blocked" },
  { id: "done", label: "Done" },
];

export const LIST_PRIORITIES: ReadonlyArray<{ id: SlackListPriority; label: string }> = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
  { id: "urgent", label: "Urgent" },
];

export const listItemFormSchema = z.object({
  title: z.string().trim().min(1, "Task title is required").max(160, "Title is too long"),
  status: z.enum(["todo", "in_progress", "blocked", "done"]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  assignee: z.string().trim().max(60),
  dueDate: z.string().trim().max(20),
});

function keyOf(workspaceId: string, channelId: string): string {
  return `${LISTS_STORAGE_PREFIX}${workspaceId}:${channelId}`;
}

export function loadLocalLists(workspaceId: string, channelId: string): SlackListBoard[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(keyOf(workspaceId, channelId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SlackListBoard[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalLists(
  workspaceId: string,
  channelId: string,
  boards: SlackListBoard[],
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(keyOf(workspaceId, channelId), JSON.stringify(boards));
  } catch {
    // Ignore storage quota errors.
  }
}

export function createDefaultBoard(channelId: string, channelLabel: string): SlackListBoard {
  return {
    id: `local_list_${channelId}`,
    channelId,
    title: `${channelLabel} Tasks`,
    items: [],
    updatedAt: Math.floor(Date.now() / 1000),
    remoteSynced: false,
  };
}

export function nextListStatus(current: SlackListStatus): SlackListStatus {
  const idx = LIST_STATUSES.findIndex((s) => s.id === current);
  return LIST_STATUSES[(idx + 1) % LIST_STATUSES.length].id;
}

export function nextListPriority(current: SlackListPriority): SlackListPriority {
  const idx = LIST_PRIORITIES.findIndex((p) => p.id === current);
  return LIST_PRIORITIES[(idx + 1) % LIST_PRIORITIES.length].id;
}

export function filterListItems(
  items: SlackListItem[],
  query: string,
  statusFilter: SlackListStatus | "all",
): SlackListItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (statusFilter !== "all" && item.status !== statusFilter) return false;
    if (!q) return true;
    return item.title.toLowerCase().includes(q) || (item.assignee ?? "").toLowerCase().includes(q);
  });
}

export function groupItemsByStatus(
  items: SlackListItem[],
): Record<SlackListStatus, SlackListItem[]> {
  const grouped: Record<SlackListStatus, SlackListItem[]> = {
    todo: [],
    in_progress: [],
    blocked: [],
    done: [],
  };
  for (const item of items) {
    grouped[item.status].push(item);
  }
  return grouped;
}

export function replaceListItem(
  items: SlackListItem[],
  id: string,
  replacement?: SlackListItem,
  fallbackIndex = 0,
): SlackListItem[] {
  const index = items.findIndex((item) => item.id === id);
  const next = items.filter((item) => item.id !== id && item.id !== replacement?.id);
  if (replacement) next.splice(index === -1 ? fallbackIndex : index, 0, replacement);
  return next;
}
