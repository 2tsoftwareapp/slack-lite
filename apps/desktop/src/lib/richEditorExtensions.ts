import Placeholder from "@tiptap/extension-placeholder";
import { Extension, Node } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

const SlackToken = Node.create({
  name: "slackToken",
  group: "inline",
  inline: true,
  atom: true,
  selectable: false,
  addAttributes() {
    return {
      token: { default: "", rendered: false },
      label: { default: "", rendered: false },
      variant: { default: "mention", rendered: false },
      src: { default: null, rendered: false },
    };
  },
  renderHTML({ node }) {
    const { token, label, variant, src } = node.attrs;
    if (variant === "emoji") {
      return src
        ? ["img", { src, alt: label, class: "sl-inline-emoji", "data-slack-token": token }]
        : ["span", { "data-slack-token": token }, label];
    }
    return ["span", { class: `sl-chip sl-chip-${variant}`, "data-slack-token": token }, label];
  },
  renderText({ node }) {
    return node.attrs.label;
  },
});

const SlackMrkdwnAttributes = Extension.create({
  name: "slackMrkdwnAttributes",
  addGlobalAttributes() {
    return [
      {
        types: ["bold", "italic", "strike", "code"],
        attributes: {
          depth: { default: null, rendered: false },
        },
      },
      {
        types: ["link"],
        attributes: {
          sourceHref: { default: null, rendered: false },
          explicitLabel: { default: false, rendered: false },
        },
      },
      {
        types: ["paragraph"],
        attributes: {
          quotePrefix: { default: null, rendered: false },
        },
      },
      {
        types: ["listItem"],
        attributes: {
          listPrefix: { default: null, rendered: false },
        },
      },
      {
        types: ["codeBlock"],
        attributes: {
          fenceBefore: { default: true, rendered: false },
          fenceAfter: { default: true, rendered: false },
        },
      },
    ];
  },
});

export function slackMessageExtensions(placeholder = "") {
  // StarterKit supplies the installed chat primitives and history from one dependency.
  return [
    StarterKit.configure({
      document: undefined,
      paragraph: {},
      text: undefined,
      hardBreak: {},
      bold: {},
      italic: {},
      strike: {},
      code: {},
      link: { openOnClick: false, autolink: false, linkOnPaste: false },
      bulletList: {},
      orderedList: {},
      listItem: {},
      blockquote: {},
      codeBlock: {},
      undoRedo: {},
      dropcursor: false,
      gapcursor: false,
      heading: false,
      horizontalRule: false,
      underline: false,
      listKeymap: false,
      trailingNode: false,
    }),
    Placeholder.configure({ placeholder }),
    SlackToken,
    SlackMrkdwnAttributes,
  ];
}
