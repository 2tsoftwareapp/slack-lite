import { describe, expect, test } from "bun:test";
import { ensureFullEmojiData, formatReactionLabel } from "./slackEmoji";
import { closeTruncatedCodeFence, parseSlackText, splitSlackBlocks } from "./slackFormat";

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

  test("keeps code blocks intact when truncated or containing list/quote lines", () => {
    const truncated = closeTruncatedCodeFence("TC cần sửa lại\n```■ SC17021\n- item 1");
    const blocks = splitSlackBlocks(truncated);
    expect(blocks).toHaveLength(1);
    expect(parseSlackText(blocks[0].content)).toEqual([
      { type: "text", value: "TC cần sửa lại\n" },
      { type: "codeblock", value: "■ SC17021\n- item 1" },
    ]);

    // Single-line code block followed by a quote must not swallow the quote
    expect(splitSlackBlocks("```inline```\n> quote after")).toEqual([
      { kind: "paragraph", content: "```inline```" },
      { kind: "quote", content: "quote after" },
    ]);

    // Snake_case identifiers must not turn into italics
    expect(parseSlackText("check foo_bar_baz and _italic_")).toEqual([
      { type: "text", value: "check foo_bar_baz and " },
      { type: "italic", value: "italic" },
    ]);

    // Relative links display label as plain text; mailto links remain clickable
    expect(parseSlackText("see <.claude/doc.md|plan T_00011> or <mailto:a@b.com|email>")).toEqual([
      { type: "text", value: "see " },
      { type: "text", value: "plan T_00011" },
      { type: "text", value: " or " },
      { type: "link", href: "mailto:a@b.com", label: "email" },
    ]);
  });

  test("resolves known emoji reactions and preserves custom shortcodes", async () => {
    expect(formatReactionLabel("eyes")).toBe("👀");
    expect(formatReactionLabel("+1::skin-tone-3")).toBe("👍🏼");
    expect(formatReactionLabel("bow")).toBe("🙇");
    expect(formatReactionLabel("jp")).toBe("🇯🇵");
    expect(formatReactionLabel("custom_team_parrot")).toBe(":custom_team_parrot:");

    await ensureFullEmojiData();
    expect(parseSlackText(":man-gesturing-ok::skin-tone-6:")).toEqual([
      { type: "emoji", value: "🙆🏿‍♂️" },
    ]);
  });
});
