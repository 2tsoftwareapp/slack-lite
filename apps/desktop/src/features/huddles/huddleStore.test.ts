import { describe, expect, test } from "bun:test";
import {
  buildSlackHuddleUrl,
  formatHuddleDuration,
  useHuddleStore,
} from "./huddleStore";

describe("huddleStore", () => {
  test("builds Slack huddle URLs and formats elapsed timer", () => {
    expect(buildSlackHuddleUrl("https://acme.slack.com/", "T1", "C2")).toBe(
      "https://acme.slack.com/huddle/T1/C2",
    );
    expect(buildSlackHuddleUrl(null, "T1", "C2")).toBe("https://app.slack.com/huddle/T1/C2");
    expect(formatHuddleDuration(1_000, 66_000)).toBe("1:05");
  });

  test("manages active huddle lifecycle, toggles, reactions, and leave cleanup", () => {
    const store = useHuddleStore.getState();
    store.leaveHuddle();

    store.startHuddle({
      workspaceId: "T1",
      channelId: "C_ALPHA",
      channelName: "#alpha-dev",
      workspaceUrl: "https://acme.slack.com",
    });

    expect(useHuddleStore.getState().active?.channelId).toBe("C_ALPHA");
    expect(useHuddleStore.getState().active?.muted).toBe(false);

    store.toggleMute();
    store.toggleCamera();
    store.toggleScreenShare();
    store.sendReaction("🎉");

    const state = useHuddleStore.getState();
    expect(state.active?.muted).toBe(true);
    expect(state.active?.cameraOn).toBe(true);
    expect(state.active?.screenSharing).toBe(true);
    expect(state.reactions.map((r) => r.emoji)).toEqual(["🎉"]);

    store.leaveHuddle();
    expect(useHuddleStore.getState().active).toBeNull();
    expect(useHuddleStore.getState().reactions).toHaveLength(0);
  });
});
