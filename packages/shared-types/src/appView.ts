export interface BlockActionOption {
  text: string;
  value: string;
}

export interface BlockActionElement {
  elementType:
    | "button"
    | "static_select"
    | "datepicker"
    | "timepicker"
    | "checkboxes"
    | "overflow"
    | "plain_text_input";
  actionId: string;
  blockId: string;
  text: string | null;
  value: string | null;
  style: string | null;
  url: string | null;
  initialValue: string | null;
  initialValues: string[];
  options: BlockActionOption[];
}

export interface AppViewBlock {
  blockType: "header" | "section" | "divider" | "context" | "actions" | "input";
  blockId: string;
  text: string | null;
  label: string | null;
  hint: string | null;
  optional: boolean;
  multiline: boolean;
  placeholder: string | null;
  inputElement: BlockActionElement | null;
  actions: BlockActionElement[];
}

export interface AppViewSurface {
  viewId: string;
  viewType: "home" | "modal";
  title: string;
  submitLabel: string | null;
  closeLabel: string | null;
  callbackId: string | null;
  appId: string | null;
  blocks: AppViewBlock[];
}
