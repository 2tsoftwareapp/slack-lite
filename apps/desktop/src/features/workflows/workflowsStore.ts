import { z } from "zod";
import type { WorkflowShortcut } from "@/types";

const WORKFLOWS_STORAGE_PREFIX = "slacklite:workflows:";

export const workflowShortcutSchema = z.object({
  title: z.string().trim().min(1, "Workflow title is required").max(80),
  triggerUrl: z
    .string()
    .trim()
    .refine((v) => v.startsWith("https://"), "Must be a valid https:// Slack workflow URL"),
  description: z.string().trim().max(160),
});

function keyOf(workspaceId: string, channelId: string): string {
  return `${WORKFLOWS_STORAGE_PREFIX}${workspaceId}:${channelId}`;
}

export function loadLocalWorkflows(workspaceId: string, channelId: string): WorkflowShortcut[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(keyOf(workspaceId, channelId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WorkflowShortcut[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalWorkflows(
  workspaceId: string,
  channelId: string,
  items: WorkflowShortcut[],
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(keyOf(workspaceId, channelId), JSON.stringify(items));
  } catch {
    // Ignore storage quota errors.
  }
}
