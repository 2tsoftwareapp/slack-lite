import { describe, expect, test } from "bun:test";
import { navigateToDeepLink, parseSlackDeepLink } from "./deepLink";
import type { NotificationNavigator } from "./notificationJump";

describe("deepLink", () => {
  test("parses slack://channel, slack://user, and https://*.slack.com/archives/ URLs", () => {
    expect(
      parseSlackDeepLink("slack://channel?team=T1&id=C2&message=1700.1&thread_ts=1700.0"),
    ).toEqual({
      workspaceId: "T1",
      channelId: "C2",
      userId: null,
      ts: "1700.1",
      threadTs: "1700.0",
      rawUrl: "slack://channel?team=T1&id=C2&message=1700.1&thread_ts=1700.0",
    });

    expect(parseSlackDeepLink("slack://user?team=T1&id=U9")?.userId).toBe("U9");

    const web = parseSlackDeepLink("https://acme.slack.com/archives/C_ALPHA/p1700000100000200");
    expect(web?.channelId).toBe("C_ALPHA");
    expect(web?.ts).toBe("1700000100.000200");

    expect(parseSlackDeepLink("https://example.com/foo")).toBeNull();
  });

  test("navigates to channel + message via jumpToNotificationTarget", async () => {
    const calls: string[] = [];
    const nav: NotificationNavigator = {
      activeWorkspaceId: "T1",
      setActivePanel: (p) => calls.push(`panel:${p}`),
      setRailView: (v) => calls.push(`rail:${v}`),
      setHomeSubView: (v) => calls.push(`sub:${v}`),
      setSearchOpen: (o) => calls.push(`search:${o}`),
      selectWorkspace: async (id) => {
        calls.push(`ws:${id}`);
      },
      selectChannel: async (id) => {
        calls.push(`ch:${id}`);
      },
      openSearchHit: async (ch, ts) => {
        calls.push(`hit:${ch}:${ts}`);
      },
    };

    const target = parseSlackDeepLink("slack://channel?team=T1&id=C_ALPHA&message=1700.1")!;
    const ok = await navigateToDeepLink(target, nav);
    expect(ok).toBe(true);
    expect(calls).toContain("hit:C_ALPHA:1700.1");
  });
});
