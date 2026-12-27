export interface RealtimeStatus {
  connected: boolean;
  workspaceId: string | null;
}

export type RealtimeEvent =
  | { kind: "connected"; workspaceId: string }
  | { kind: "disconnected"; workspaceId: string; reason: string | null }
  | {
      kind: "message";
      workspaceId: string;
      channelId: string;
      ts: string;
      threadTs: string | null;
      userId: string | null;
      text: string;
    }
  | {
      kind: "message_changed";
      workspaceId: string;
      channelId: string;
      ts: string;
      text: string;
      editedTs: string | null;
    }
  | { kind: "message_deleted"; workspaceId: string; channelId: string; ts: string }
  | {
      kind: "reaction_added";
      workspaceId: string;
      channelId: string;
      ts: string;
      reaction: string;
      userId: string;
    }
  | {
      kind: "reaction_removed";
      workspaceId: string;
      channelId: string;
      ts: string;
      reaction: string;
      userId: string;
    }
  | { kind: "user_typing"; workspaceId: string; channelId: string; userId: string }
  | { kind: "channel_marked"; workspaceId: string; channelId: string; ts: string }
  | { kind: "presence_change"; workspaceId: string; userId: string; presence: string };

export interface NotificationJumpTarget {
  workspaceId: string;
  channelId: string;
  ts: string | null;
  threadTs: string | null;
}

export interface AutostartState {
  enabled: boolean;
  startMinimized: boolean;
}
