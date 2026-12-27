import { describe, expect, test } from "bun:test";
import {
  jumpToNotificationTarget,
  type NotificationNavigator,
  useNotificationToastStore,
} from "./notificationJump";

describe("notificationJump", () => {
  test("switches workspace first when target workspace differs, then opens exact message & thread", async () => {
    const calls: string[] = [];
    const nav: NotificationNavigator = {
      activeWorkspaceId: "W_OLD",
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
      openSearchHit: async (ch, ts, tts) => {
        calls.push(`hit:${ch}:${ts}:${tts ?? ""}`);
      },
    };

    await jumpToNotificationTarget(
      { workspaceId: "W_NEW", channelId: "C_ALPHA", ts: "1700.1", threadTs: "1700.0" },
      nav,
    );

    expect(calls).toEqual([
      "panel:messages",
      "rail:home",
      "sub:channel",
      "search:false",
      "ws:W_NEW",
      "hit:C_ALPHA:1700.1:1700.0",
    ]);
  });

  test("skips workspace switch when already active and selects channel when ts is null", async () => {
    const calls: string[] = [];
    const nav: NotificationNavigator = {
      activeWorkspaceId: "W1",
      setActivePanel: () => {},
      setRailView: () => {},
      setHomeSubView: () => {},
      setSearchOpen: () => {},
      selectWorkspace: async (id) => {
        calls.push(`ws:${id}`);
      },
      selectChannel: async (id) => {
        calls.push(`ch:${id}`);
      },
      openSearchHit: async () => {
        calls.push("hit");
      },
    };

    await jumpToNotificationTarget(
      { workspaceId: "W1", channelId: "C_ZEBRA", ts: null, threadTs: null },
      nav,
    );

    expect(calls).toEqual(["ch:C_ZEBRA"]);
  });

  test("caps stacked notification toasts at 3 and supports dismiss", () => {
    const store = useNotificationToastStore.getState();
    store.clear();
    const id1 = store.push({ title: "1", body: "a", subtitle: null, target: null });
    store.push({ title: "2", body: "b", subtitle: null, target: null });
    store.push({ title: "3", body: "c", subtitle: null, target: null });
    const id4 = store.push({ title: "4", body: "d", subtitle: null, target: null });

    expect(useNotificationToastStore.getState().toasts.map((t) => t.title)).toEqual([
      "2",
      "3",
      "4",
    ]);
    expect(id1).not.toBe(id4);

    store.dismiss(id4);
    expect(useNotificationToastStore.getState().toasts.map((t) => t.title)).toEqual(["2", "3"]);
    store.clear();
  });
});
