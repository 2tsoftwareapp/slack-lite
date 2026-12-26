import { describe, expect, test } from "bun:test";
import { classifySystemEvent, formatRelativeEditTime } from "./systemEvent";

describe("systemEvent", () => {
  test("classifies Slack join, leave, topic, purpose, pin, rename, and archive banners", () => {
    expect(classifySystemEvent("<@U123|Charlie> has joined the channel")).toBe("join");
    expect(classifySystemEvent("<@U123|Charlie> has left the channel")).toBe("leave");
    expect(classifySystemEvent("<@U123> set the channel topic: Release v0.5")).toBe("topic");
    expect(classifySystemEvent("<@U123> set the channel description: Core ops")).toBe("purpose");
    expect(classifySystemEvent("<@U123> pinned a message to this channel.")).toBe("pin");
    expect(classifySystemEvent("<@U123> renamed the channel from #old to #new")).toBe("rename");
    expect(classifySystemEvent("<@U123> archived the channel")).toBe("archive");
    expect(classifySystemEvent("Regular chat message about deployment")).toBeNull();
  });

  test("formats relative edit timestamps cleanly", () => {
    const now = 1_700_000_000_000;
    expect(formatRelativeEditTime(`${now / 1000 - 20}.000100`, now)).toBe("Just now");
    expect(formatRelativeEditTime(`${now / 1000 - 300}.000100`, now)).toBe("5m ago");
    expect(formatRelativeEditTime(`${now / 1000 - 7200}.000100`, now)).toBe("2h ago");
    expect(formatRelativeEditTime(`${now / 1000 - 3 * 86400}.000100`, now)).toBe("3d ago");
  });
});
