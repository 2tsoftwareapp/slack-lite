import { describe, expect, test } from "bun:test";
import { Editor, getSchema } from "@tiptap/react";
import { getSlackCaretTrigger, isHttpUrl, pasteSlackEditorText } from "./richEditorCommands";
import { slackMessageExtensions } from "./richEditorExtensions";
import { slackDocToMrkdwn, slackMrkdwnToDoc } from "./slackRichText";

const schema = getSchema(slackMessageExtensions());

describe("Slack chat editor codec", () => {
  const drafts = [
    "",
    "  *bold* _italic_ ~strike~ `code`  ",
    "before * bold _nested_ * after and _*other order*_",
    "first\n\nsecond\n\n",
    "• first\n- second\n* third\n\n3. third\n  7. seventh",
    "> quoted\n&gt; *also quoted*\n>\nnormal",
    "```\n\n  some code\n- not a list\n<@U123>\n\n```\nnext",
    "```code on the opening line\nlast line```",
    "before <https://example.com/a?q=1&amp;r=2| Example > <https://example.com>",
    "<https://example.com|https://example.com>",
    "<@U123|A &amp; B> <@U456> <#C123|general> <!here> <!subteam^S123|@support>",
    "<!subteam^S123> :party_blob: :smile: :thumbsup::skin-tone-3:",
    "# status\n## heading\n---\n| a | b |",
  ];

  test.each(drafts)("round-trips %j through the actual TipTap schema", (draft) => {
    const doc = schema.nodeFromJSON(
      slackMrkdwnToDoc(draft, { party_blob: "https://example.com/emoji.png" }),
    );
    doc.check();
    expect(slackDocToMrkdwn(doc.toJSON())).toBe(draft);
  });

  test("hydrates editor marks, blocks and atomic Slack tokens", () => {
    const doc = schema.nodeFromJSON(
      slackMrkdwnToDoc("*bold* <@U1|A &amp; B>\n2. list\n> quote\n```\nx\n```"),
    );
    expect(doc.firstChild?.firstChild?.marks[0].type.name).toBe("bold");
    expect(doc.firstChild?.lastChild?.attrs.label).toBe("@A & B");
    expect(doc.firstChild?.lastChild?.isAtom).toBe(true);
    expect(doc.child(1).type.name).toBe("orderedList");
    expect(doc.child(1).attrs.start).toBe(2);
    expect(doc.child(2).type.name).toBe("blockquote");
    expect(doc.child(3).type.name).toBe("codeBlock");
    expect(schema.nodes.heading).toBeUndefined();
    expect(schema.nodes.table).toBeUndefined();
  });

  test("serializes marks spanning adjacent text and soft line breaks", () => {
    const bold = { type: "bold" };
    const doc = schema.nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "first ", marks: [bold] },
            { type: "text", text: "both", marks: [bold, { type: "italic" }] },
            { type: "hardBreak", marks: [bold] },
            { type: "text", text: "second", marks: [bold] },
          ],
        },
      ],
    });
    expect(slackDocToMrkdwn(doc.toJSON())).toBe("*first _both_*\n*second*");
  });

  test("pastes literal text and blank lines into the active selection", () => {
    const editor = new Editor({
      element: null,
      extensions: slackMessageExtensions(),
      content: slackMrkdwnToDoc("left replaced right"),
    });
    editor.commands.setTextSelection({ from: 6, to: 14 });
    pasteSlackEditorText(editor, "<@U123>\r\n\r\n<b>");
    expect(slackDocToMrkdwn(editor.getJSON())).toBe("left <@U123>\n\n<b> right");
    expect(editor.getJSON().content?.[0].content?.[0].type).toBe("text");
    editor.destroy();
  });

  test("maps suggestions to document positions and only opens slash autocomplete at the start", () => {
    const editor = new Editor({
      element: null,
      extensions: slackMessageExtensions(),
      content: slackMrkdwnToDoc("/gif\n*first*\n/gif"),
    });
    editor.commands.setTextSelection(5);
    expect(getSlackCaretTrigger(editor)).toEqual({ kind: "slash", query: "gif", start: 1, end: 5 });
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    expect(getSlackCaretTrigger(editor)).toBeNull();
    editor.commands.setContent(slackMrkdwnToDoc("<@U123> @na"));
    editor.commands.setTextSelection(6);
    expect(getSlackCaretTrigger(editor)).toEqual({
      kind: "mention",
      query: "na",
      start: 3,
      end: 6,
    });
    editor.destroy();
  });

  test("accepts HTTP(S) URLs for paste onto a selection", () => {
    expect(isHttpUrl("https://slack.com/features")).toBe(true);
    expect(isHttpUrl("  http://example.com/a?b=1#c  ")).toBe(true);
    expect(isHttpUrl("hello world")).toBe(false);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("https://a.com https://b.com")).toBe(false);
  });
});
