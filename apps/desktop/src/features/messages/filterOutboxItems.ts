import type { OutboxItem } from "@/types";

export function filterOutboxItems(
  items: OutboxItem[],
  workspaceId: string,
  channelId: string,
  threadTs?: string,
): OutboxItem[] {
  return items.filter(
    (item) =>
      item.workspaceId === workspaceId &&
      item.channelId === channelId &&
      (threadTs === undefined ? !item.threadTs : item.threadTs === threadTs),
  );
}
