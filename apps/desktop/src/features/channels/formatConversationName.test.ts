import { describe, expect, test } from "bun:test";
import { formatConversationName } from "./formatConversationName";

describe("formatConversationName", () => {
  test("formats mpdm group DM slugs into readable member lists", () => {
    expect(
      formatConversationName({
        name: "mpdm-truong--tuan--linh-1",
        conversationType: "mpim",
      }),
    ).toBe("truong, tuan, linh");
  });

  test("preserves regular channel and DM display names", () => {
    expect(
      formatConversationName({
        name: "paas-system-design-review",
        conversationType: "public_channel",
      }),
    ).toBe("paas-system-design-review");
    expect(
      formatConversationName({
        name: "Tuan Nguyen",
        conversationType: "im",
      }),
    ).toBe("Tuan Nguyen");
  });
});
