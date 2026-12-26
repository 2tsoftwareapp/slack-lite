import { describe, expect, test } from "bun:test";
import { isHttpUrl } from "./richEditorCommands";
import { buildChipHtml, slackMrkdwnToEditorHtml } from "./slackRichText";

describe("slackRichText", () => {
  test("renders mentions, channels, and broadcasts as non-editable chips", () => {
    const html = slackMrkdwnToEditorHtml(
      "Hi <@U0AQRGY8KDW|Tuan be> check <#C123|general> <!here>",
    );
    expect(html).toContain('data-slack-token="&lt;@U0AQRGY8KDW|Tuan be&gt;"');
    expect(html).toContain(">@Tuan be</span>");
    expect(html).toContain('data-slack-token="&lt;#C123|general&gt;"');
    expect(html).toContain(">#general</span>");
    expect(html).toContain('data-slack-token="&lt;!here&gt;"');
    expect(html).toContain(">@here</span>");
  });

  test("converts inline formatting and links to semantic HTML", () => {
    const html = slackMrkdwnToEditorHtml(
      "*bold* _italic_ ~strike~ `code` <https://example.com|Example>",
    );
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>italic</em>");
    expect(html).toContain("<s>strike</s>");
    expect(html).toContain("<code>code</code>");
    expect(html).toContain('<a href="https://example.com">Example</a>');
  });

  test("escapes HTML safely in chip labels", () => {
    const chip = buildChipHtml("<@U1|A<B>>", "@A<B>", "mention");
    expect(chip).toContain("&lt;B&gt;");
    expect(chip).not.toContain("<B>");
  });

  test("validates http(s) URLs for paste-onto-selection linking", () => {
    expect(isHttpUrl("https://slack.com/features")).toBe(true);
    expect(isHttpUrl("  http://example.com/a?b=1#c  ")).toBe(true);
    expect(isHttpUrl("hello world")).toBe(false);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("https://a.com https://b.com")).toBe(false);
  });
});
