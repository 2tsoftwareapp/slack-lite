export interface WorkflowShortcut {
  id: string;
  title: string;
  description: string | null;
  channelId: string | null;
  triggerUrl: string | null;
  appName: string | null;
  isFeatured: boolean;
}

export interface WorkflowTriggerResult {
  ok: boolean;
  message: string;
  openedUrl: string | null;
}
