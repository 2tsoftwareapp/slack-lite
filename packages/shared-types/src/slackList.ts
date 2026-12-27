export type SlackListStatus = "todo" | "in_progress" | "blocked" | "done";
export type SlackListPriority = "low" | "medium" | "high" | "urgent";

export interface SlackListItem {
  id: string;
  title: string;
  status: SlackListStatus;
  priority: SlackListPriority;
  assignee: string | null;
  dueDate: string | null;
  completed: boolean;
  updatedAt: number;
}

export interface SlackListBoard {
  id: string;
  channelId: string;
  title: string;
  items: SlackListItem[];
  updatedAt: number;
  remoteSynced: boolean;
}
