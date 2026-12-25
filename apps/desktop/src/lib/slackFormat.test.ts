import { describe, expect, test } from "bun:test";
import { parseSlackText } from "./slackFormat";

describe("parseSlackText", () => {
  test("parses links, mentions, channels, inline code, bold, and entities", () => {
    const tokens = parseSlackText(
      "Hi <@U123|truong> check <#C999|paas-qa> &amp; <https://github.com|GitHub> with *bold* and `bun dev`",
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
    ]);
  });

  test("parses fenced code blocks", () => {
    const tokens = parseSlackText("Run:\n```bun run dev```");
    expect(tokens).toEqual([
      { type: "text", value: "Run:\n" },
      { type: "codeblock", value: "bun run dev" },
    ]);
  });
});
