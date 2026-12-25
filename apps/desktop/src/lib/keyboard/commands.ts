import type { KeyBinding, KeyCombo, KeyCommand, KeyModifiers } from "./keys";
import { isMacPlatform } from "./matcher";

/**
 * Expands a single command with multiple shortcut combos into KeyBinding entries.
 */
export function defineCommand(command: KeyCommand): KeyBinding[] {
  return command.combos.map((combo) => ({
    ...combo,
    allowInInput: command.allowInInput,
    preventDefault: command.preventDefault,
    enabled: command.enabled,
    handler: command.handler,
  }));
}

/**
 * Generates indexed number shortcuts (1..count, up to 9) across one or more modifier sets.
 */
export function createNumberShortcutBindings(options: {
  count: number;
  modifiers: readonly KeyModifiers[];
  allowInInput?: boolean;
  preventDefault?: boolean;
  enabled?: boolean;
  onSelect: (index: number, event: KeyboardEvent) => void;
}): KeyBinding[] {
  const limit = Math.min(Math.max(options.count, 0), 9);
  const bindings: KeyBinding[] = [];

  for (let i = 0; i < limit; i += 1) {
    const digit = String(i + 1);
    const combos: KeyCombo[] = options.modifiers.map((mods) => ({
      ...mods,
      key: digit,
      code: `Digit${digit}`,
    }));
    bindings.push(
      ...defineCommand({
        combos,
        allowInInput: options.allowInInput,
        preventDefault: options.preventDefault,
        enabled: options.enabled,
        handler: (event) => options.onSelect(i, event),
      }),
    );
  }

  return bindings;
}

export function formatShortcut(
  binding: Pick<KeyBinding, "key" | "mod" | "ctrl" | "meta" | "shift" | "alt">,
  isMac: boolean = isMacPlatform(),
): string {
  const parts: string[] = [];
  const useMeta = binding.meta ?? (binding.mod ? isMac : false);
  const useCtrl = binding.ctrl ?? (binding.mod ? !isMac : false);

  if (useCtrl) parts.push(isMac ? "⌃" : "Ctrl");
  if (binding.alt) parts.push(isMac ? "⌥" : "Alt");
  if (binding.shift) parts.push(isMac ? "⇧" : "Shift");
  if (useMeta) parts.push(isMac ? "⌘" : "Meta");

  const label =
    binding.key.length === 1
      ? binding.key.toUpperCase()
      : binding.key === "Escape"
        ? "Esc"
        : binding.key;
  parts.push(label);

  return isMac ? parts.join("") : parts.join("+");
}
