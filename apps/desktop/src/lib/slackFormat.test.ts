import { describe, expect, test } from "bun:test";
import { parseSlackText, splitSlackBlocks } from "./slackFormat";
import { formatReactionLabel } from "./slackEmoji";

describe("parseSlackText", () => {
  test("parses links, mentions, channels, inline code, bold, emojis, and entities", () => {
    const tokens = parseSlackText(
      "Hi <@U123|truong> check <#C999|paas-qa> &amp; <https://github.com|GitHub> with *bold* and `bun dev` :clown_face:",
    );

    expect(tokens).toEqual([
      { type: "text", value: "Hi " },
      { type: "mention", label: "@truong" },
      { type: "text", value: " check " },
      { type: "channel", label: "#paas-qa" },
      { type: "text", value: " & " },
      { type: "link", href: "https://github.com", label: "GitHub" },
      { type: "text", value: " with " },
      { type: "bold", value: "bold" },
      { type: "text", value: " and " },
      { type: "code", value: "bun dev" },
      { type: "text", value: " " },
      { type: "emoji", value: "🤡" },
    ]);
  });

  test("parses fenced code blocks and Slack blockquotes", () => {
    expect(parseSlackText("Run:\n```bun run dev```")).toEqual([
      { type: "text", value: "Run:\n" },
      { type: "codeblock", value: "bun run dev" },
    ]);

    expect(splitSlackBlocks("&gt; quoted line\nregular reply")).toEqual([
      { kind: "quote", content: "quoted line" },
      { kind: "paragraph", content: "regular reply" },
    ]);
  });

  test("resolves known emoji reactions and preserves custom shortcodes", () => {
    expect(formatReactionLabel("eyes")).toBe("👀");
    expect(formatReactionLabel("+1::skin-tone-3")).toBe("👍");
    expect(formatReactionLabel("custom_team_parrot")).toBe(":custom_team_parrot:");
  });
});
