import { describe, expect, it } from "bun:test";
import { shouldDeliverChannelNotification } from "./notificationPrefs";

describe("shouldDeliverChannelNotification", () => {
  it("silences when global mode is off or channel is muted", () => {
    expect(
      shouldDeliverChannelNotification({
        globalMode: "off",
        override: "all",
        isMuted: false,
        isDm: true,
        mentionsSelf: true,
      }),
    ).toBe(false);
    expect(
      shouldDeliverChannelNotification({
        globalMode: "all",
        override: "all",
        isMuted: true,
        isDm: false,
        mentionsSelf: true,
      }),
    ).toBe(false);
  });

  it("applies per-channel overrides independently of global mode", () => {
    expect(
      shouldDeliverChannelNotification({
        globalMode: "mentions_and_dms",
        override: "all",
        isMuted: false,
        isDm: false,
        mentionsSelf: false,
      }),
    ).toBe(true);
    expect(
      shouldDeliverChannelNotification({
        globalMode: "all",
        override: "mentions",
        isMuted: false,
        isDm: false,
        mentionsSelf: false,
      }),
    ).toBe(false);
    expect(
      shouldDeliverChannelNotification({
        globalMode: "all",
        override: "mentions",
        isMuted: false,
        isDm: false,
        mentionsSelf: true,
      }),
    ).toBe(true);
    expect(
      shouldDeliverChannelNotification({
        globalMode: "all",
        override: "nothing",
        isMuted: false,
        isDm: true,
        mentionsSelf: true,
      }),
    ).toBe(false);
  });

  it("delivers keyword alerts in mentions_and_dms mode while respecting mute and nothing overrides", () => {
    expect(
      shouldDeliverChannelNotification({
        globalMode: "mentions_and_dms",
        override: "default",
        isMuted: false,
        isDm: false,
        mentionsSelf: false,
        matchesKeyword: true,
        dndQuiet: false,
      }),
    ).toBe(true);
    expect(
      shouldDeliverChannelNotification({
        globalMode: "mentions_and_dms",
        override: "nothing",
        isMuted: false,
        isDm: false,
        mentionsSelf: false,
        matchesKeyword: true,
        dndQuiet: false,
      }),
    ).toBe(false);
  });
});
