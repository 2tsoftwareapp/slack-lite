export const KEYS = {
  ESCAPE: "Escape",
  ENTER: "Enter",
  TAB: "Tab",
  SPACE: " ",
  BACKSPACE: "Backspace",
  ARROW_UP: "ArrowUp",
  ARROW_DOWN: "ArrowDown",
  ARROW_LEFT: "ArrowLeft",
  ARROW_RIGHT: "ArrowRight",
  SLASH: "/",
  COMMA: ",",
  K: "k",
  M: "m",
  R: "r",
  N: "n",
} as const;

export type KeyEventType = "keydown" | "keyup";

export interface KeyModifiers {
  /** Platform primary modifier: Cmd (metaKey) on macOS, Ctrl (ctrlKey) on Windows/Linux. */
  mod?: boolean;
  ctrl?: boolean;
  meta?: boolean;
  shift?: boolean;
  alt?: boolean;
}

export interface KeyCombo extends KeyModifiers {
  /** KeyboardEvent.key value (case-insensitive for letters; digits "0"-"9" also match Digit/Numpad codes). */
  key: string;
  /** Optional physical KeyboardEvent.code (e.g. "Digit1", "KeyK"). */
  code?: string;
}

export interface KeyBinding extends KeyCombo {
  /** Whether the binding fires while focus is inside an input, textarea, select, or contentEditable. */
  allowInInput?: boolean;
  /** Calls event.preventDefault() on match (defaults to true). */
  preventDefault?: boolean;
  /** Calls event.stopPropagation() on match (defaults to false). */
  stopPropagation?: boolean;
  /** A matching priority binding takes exclusive ownership on its listener target. Higher wins. */
  priority?: number;
  /** Dynamically enable/disable this binding (defaults to true). */
  enabled?: boolean;
  handler: (event: KeyboardEvent) => void;
}

export interface KeyCommand {
  /** One or more key combinations that trigger the same command (e.g. Alt+1, Ctrl+1, Cmd+1). */
  combos: readonly KeyCombo[];
  allowInInput?: boolean;
  preventDefault?: boolean;
  enabled?: boolean;
  handler: (event: KeyboardEvent) => void;
}

export interface KeyListenerTarget {
  addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
  removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
}
