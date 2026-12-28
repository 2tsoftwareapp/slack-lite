import { expect, test } from "bun:test";
import type { AppViewBlock, BlockActionElement } from "@/types";
import { serializeAppModalState } from "./appModalPayload";

function block(blockId: string, elementType: BlockActionElement["elementType"]): AppViewBlock {
  return {
    blockType: "input",
    blockId,
    optional: true,
    label: null,
    text: null,
    hint: null,
    placeholder: null,
    multiline: false,
    actions: [],
    inputElement: {
      blockId,
      actionId: "action",
      elementType,
      text: null,
      value: null,
      style: null,
      url: null,
      initialValue: null,
      initialValues: [],
      options: [],
    },
  };
}

test("serializes modal inputs into Slack block and action state", () => {
  const blocks = [
    { ...block("header", "button"), blockType: "header" as const },
    block("text.with.dots", "button"),
    block("choice", "static_select"),
    block("date", "datepicker"),
    block("time", "timepicker"),
  ];
  expect(serializeAppModalState(blocks, ["", " hello ", " red ", "2026-12-28", "08:30"])).toEqual({
    "text.with.dots": { action: { type: "plain_text_input", value: "hello" } },
    choice: { action: { type: "static_select", selected_option: { value: "red" } } },
    date: { action: { type: "datepicker", selected_date: "2026-12-28" } },
    time: { action: { type: "timepicker", selected_time: "08:30" } },
  });
});

test("preserves empty optional values and skips inputs with no element", () => {
  const blocks = [
    block("text", "button"),
    block("choice", "static_select"),
    block("date", "datepicker"),
    block("time", "timepicker"),
    { ...block("missing", "button"), inputElement: null },
  ];
  expect(serializeAppModalState(blocks, ["  ", "", " "])).toEqual({
    text: { action: { type: "plain_text_input", value: "" } },
    choice: { action: { type: "static_select", selected_option: null } },
    date: { action: { type: "datepicker", selected_date: null } },
    time: { action: { type: "timepicker", selected_time: null } },
  });
});
