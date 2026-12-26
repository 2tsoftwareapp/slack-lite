import { describe, expect, test } from "bun:test";
import {
  extractSlackPermalinks,
  formatHostDomain,
  parseSlackPermalink,
} from "./linkUnfurl";

describe("linkUnfurl", () => {
  test("parses Slack archive permalinks with and without thread_ts", () => {
    const plain = parseSlackPermalink(
      "https://acme.slack.com/archives/C01ALPHA/p1700000100123456",
    );
    expect(plain).toEqual({
      url: "https://acme.slack.com/archives/C01ALPHA/p1700000100123456",
      channelId: "C01ALPHA",
      ts: "1700000100.123456",
      threadTs: null,
    });

    const threaded = parseSlackPermalink(
      "https://acme.slack.com/archives/C01ALPHA/p1700000200654321?thread_ts=1700000100.123456&cid=C01ALPHA",
    );
    expect(threaded?.threadTs).toBe("1700000100.123456");
    expect(parseSlackPermalink("https://example.com/not-slack")).toBeNull();
  });

  test("extracts deduplicated permalinks from Slack mrkdwn text", () => {
    const text =
      "Check <https://acme.slack.com/archives/C_ALPHA/p1700000100000100|this post> and https://acme.slack.com/archives/C_ALPHA/p1700000100000100 again";
    const links = extractSlackPermalinks(text);
    expect(links).toHaveLength(1);
    expect(links[0].channelId).toBe("C_ALPHA");
    expect(links[0].ts).toBe("1700000100.000100");
  });

  test("formats host domain cleanly", () => {
    expect(formatHostDomain("https://www.github.com/2tsoftwareapp/slack-lite")).toBe("github.com");
    expect(formatHostDomain("invalid-url")).toBeNull();
  });
});
