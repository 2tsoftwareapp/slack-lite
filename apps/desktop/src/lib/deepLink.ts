import { z } from "zod";
import { tauriApi } from "@/services/tauri";
import type { DeepLinkTarget } from "@/types";
import { jumpToNotificationTarget, type NotificationNavigator } from "./notificationJump";

export const deepLinkFormSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Enter a slack:// or https://*.slack.com/archives/… link")
    .refine(
      (v) => parseSlackDeepLink(v) !== null,
      "Use a valid slack://channel?id=…, slack://user?id=…, or https://*.slack.com/archives/… URL",
    ),
});

function parsePTimestamp(segment: string): string | null {
  if (!segment.startsWith("p")) return null;
  const digits = segment.slice(1);
  if (digits.length < 10 || !/^\d+$/.test(digits)) return null;
  const split = digits.length - 6;
  return `${digits.slice(0, split)}.${digits.slice(split)}`;
}

/** Client-side parser mirroring Rust `deep_link::parse_deep_link`. */
export function parseSlackDeepLink(raw: string): DeepLinkTarget | null {
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const scheme = parsed.protocol.replace(":", "").toLowerCase();
  if (scheme === "slack" || scheme === "slacklite") {
    const host = parsed.hostname.toLowerCase();
    const team = parsed.searchParams.get("team") || null;
    const id = parsed.searchParams.get("id") || null;
    const ts = parsed.searchParams.get("message") || parsed.searchParams.get("ts") || null;
    const threadTs = parsed.searchParams.get("thread_ts") || null;

    if (host === "channel" || host === "open") {
      return { workspaceId: team, channelId: id, userId: null, ts, threadTs, rawUrl: trimmed };
    }
    if (host === "user") {
      return {
        workspaceId: team,
        channelId: null,
        userId: id,
        ts: null,
        threadTs: null,
        rawUrl: trimmed,
      };
    }
    return null;
  }

  if (
    (scheme === "https" || scheme === "http") &&
    (parsed.hostname.toLowerCase() === "slack.com" ||
      parsed.hostname.toLowerCase().endsWith(".slack.com"))
  ) {
    const segs = parsed.pathname.split("/").filter(Boolean);
    if (segs[0] === "archives" && segs.length >= 2) {
      return {
        workspaceId: null,
        channelId: segs[1],
        userId: null,
        ts: segs[2] ? parsePTimestamp(segs[2]) : null,
        threadTs: parsed.searchParams.get("thread_ts") || null,
        rawUrl: trimmed,
      };
    }
  }

  return null;
}

/** Navigates directly to a parsed `DeepLinkTarget` (channel, message/thread, or DM user). */
export async function navigateToDeepLink(
  target: DeepLinkTarget,
  nav: NotificationNavigator,
): Promise<boolean> {
  if (target.channelId) {
    await jumpToNotificationTarget(
      {
        workspaceId: target.workspaceId ?? nav.activeWorkspaceId ?? "",
        channelId: target.channelId,
        ts: target.ts,
        threadTs: target.threadTs,
      },
      nav,
    );
    return true;
  }

  if (target.userId) {
    const wsId = target.workspaceId ?? nav.activeWorkspaceId;
    if (!wsId) return false;
    if (target.workspaceId && target.workspaceId !== nav.activeWorkspaceId) {
      await nav.selectWorkspace(target.workspaceId);
    }
    const conv = await tauriApi.openDm(wsId, target.userId);
    nav.setActivePanel("messages");
    nav.setRailView("home");
    nav.setHomeSubView("channel");
    nav.setSearchOpen(false);
    await nav.selectChannel(conv.id, false);
    return true;
  }

  if (target.workspaceId) {
    nav.setActivePanel("messages");
    await nav.selectWorkspace(target.workspaceId);
    return true;
  }

  return false;
}
