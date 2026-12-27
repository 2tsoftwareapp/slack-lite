import { create } from "zustand";

export interface HuddleReactionBurst {
  id: string;
  emoji: string;
  createdAt: number;
}

export interface ActiveHuddle {
  workspaceId: string;
  channelId: string;
  channelName: string;
  huddleUrl: string;
  startedAt: number;
  muted: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
}

interface HuddleStoreState {
  active: ActiveHuddle | null;
  reactions: HuddleReactionBurst[];
  startHuddle: (params: {
    workspaceId: string;
    channelId: string;
    channelName: string;
    workspaceUrl?: string | null;
  }) => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  toggleScreenShare: () => void;
  sendReaction: (emoji: string) => void;
  pruneReactions: (now?: number) => void;
  leaveHuddle: () => void;
}

export const HUDDLE_QUICK_REACTIONS = ["👍", "🎉", "👏", "❤️", "😂"] as const;
const REACTION_TTL_MS = 3_500;
let seq = 0;

export function buildSlackHuddleUrl(
  workspaceUrl: string | null | undefined,
  workspaceId: string,
  channelId: string,
): string {
  const base = workspaceUrl?.replace(/\/$/, "") || "https://app.slack.com";
  return `${base}/huddle/${workspaceId}/${channelId}`;
}

export function formatHuddleDuration(startedAtMs: number, nowMs: number = Date.now()): string {
  const secs = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export const useHuddleStore = create<HuddleStoreState>((set) => ({
  active: null,
  reactions: [],

  startHuddle: ({ workspaceId, channelId, channelName, workspaceUrl }) =>
    set({
      active: {
        workspaceId,
        channelId,
        channelName,
        huddleUrl: buildSlackHuddleUrl(workspaceUrl, workspaceId, channelId),
        startedAt: Date.now(),
        muted: false,
        cameraOn: false,
        screenSharing: false,
      },
      reactions: [],
    }),

  toggleMute: () =>
    set((s) => (s.active ? { active: { ...s.active, muted: !s.active.muted } } : s)),

  toggleCamera: () =>
    set((s) => (s.active ? { active: { ...s.active, cameraOn: !s.active.cameraOn } } : s)),

  toggleScreenShare: () =>
    set((s) =>
      s.active ? { active: { ...s.active, screenSharing: !s.active.screenSharing } } : s,
    ),

  sendReaction: (emoji) =>
    set((s) => ({
      reactions: [...s.reactions.slice(-5), { id: `hr-${++seq}`, emoji, createdAt: Date.now() }],
    })),

  pruneReactions: (now = Date.now()) =>
    set((s) => ({
      reactions: s.reactions.filter((r) => now - r.createdAt < REACTION_TTL_MS),
    })),

  leaveHuddle: () => set({ active: null, reactions: [] }),
}));
