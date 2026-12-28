import type { AppViewBlock, BlockActionElement } from "@/types";

function serializeInput(type: BlockActionElement["elementType"], value: string) {
  switch (type) {
    case "static_select":
      return { type, selected_option: value ? { value } : null };
    case "datepicker":
      return { type, selected_date: value || null };
    case "timepicker":
      return { type, selected_time: value || null };
    default:
      return { type: "plain_text_input", value };
  }
}

/** Builds Slack's view.state.values object, indexed by block ID and action ID. */
export function serializeAppModalState(
  blocks: readonly AppViewBlock[],
  values: readonly string[],
): Record<string, Record<string, unknown>> {
  return Object.fromEntries(
    blocks.flatMap(({ blockType, blockId, inputElement }, index) => {
      if (blockType !== "input" || !inputElement) return [];
      const { actionId, elementType } = inputElement;
      return [[blockId, { [actionId]: serializeInput(elementType, (values[index] ?? "").trim()) }]];
    }),
  );
}
