import { QueryClient } from "@tanstack/react-query";

/**
 * Shared TanStack Query client for panel/tab CRUD data (bookmarks, members,
 * scheduled messages, sent history, Slack Connect invites, channel pins/files).
 * Core live chat timeline & RTM WebSocket state stay in Zustand to avoid dual-cache drift.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
    mutations: {
      retry: 0,
    },
  },
});

export const queryKeys = {
  bookmarks: (workspaceId: string, channelId: string) =>
    ["bookmarks", workspaceId, channelId] as const,
  channelMembers: (workspaceId: string, channelId: string) =>
    ["channelMembers", workspaceId, channelId] as const,
  workspaceUsers: (workspaceId: string) => ["workspaceUsers", workspaceId] as const,
  connectInvites: (workspaceId: string) => ["connectInvites", workspaceId] as const,
  scheduledMessages: (workspaceId: string) => ["scheduledMessages", workspaceId] as const,
  sentMessages: (workspaceId: string) => ["sentMessages", workspaceId] as const,
  channelPins: (workspaceId: string, channelId: string) =>
    ["channelPins", workspaceId, channelId] as const,
  channelFiles: (workspaceId: string, channelId: string) =>
    ["channelFiles", workspaceId, channelId] as const,
  customEmojis: (workspaceId: string) => ["customEmojis", workspaceId] as const,
  fileDetails: (workspaceId: string, fileId: string) =>
    ["fileDetails", workspaceId, fileId] as const,
  userProfile: (workspaceId: string, userId: string) =>
    ["userProfile", workspaceId, userId] as const,
  userDnd: (workspaceId: string, userId: string) => ["userDnd", workspaceId, userId] as const,
  workspaceFiles: (workspaceId: string) => ["workspaceFiles", workspaceId] as const,
  autostartState: () => ["autostartState"] as const,
  appHome: (workspaceId: string, botUserId: string) => ["appHome", workspaceId, botUserId] as const,
  channelCanvas: (workspaceId: string, channelId: string) =>
    ["channelCanvas", workspaceId, channelId] as const,
  channelCanvases: (workspaceId: string, channelId: string) =>
    ["channelCanvases", workspaceId, channelId] as const,
  channelLists: (workspaceId: string, channelId: string) =>
    ["channelLists", workspaceId, channelId] as const,
  channelWorkflows: (workspaceId: string, channelId: string) =>
    ["channelWorkflows", workspaceId, channelId] as const,
  storageBreakdown: () => ["storageBreakdown"] as const,
};
