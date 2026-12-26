import type { KeyBinding, KeyCombo } from "./keys";

export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    navigator.userAgent ??
    "";
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export function isEditableElement(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = el.tagName?.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function normalizeKey(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key;
}

function matchesKeyOrCode(
  event: Pick<KeyboardEvent, "key" | "code">,
  binding: KeyCombo,
): boolean {
  if (binding.code && event.code === binding.code) {
    return true;
  }

  if (binding.key === "Enter" && event.code === "NumpadEnter") {
    return true;
  }

  if (normalizeKey(event.key) === normalizeKey(binding.key)) {
    return true;
  }

  // macOS Option/Alt + digit emits symbols (e.g. Alt+1 => "¡"), so match physical codes too.
  if (binding.key.length === 1 && binding.key >= "0" && binding.key <= "9" && event.code) {
    return event.code === `Digit${binding.key}` || event.code === `Numpad${binding.key}`;
  }

  return false;
}

export function matchesKeyBinding(
  event: Pick<
    KeyboardEvent,
    "key" | "code" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey" | "target" | "isComposing"
  > & { keyCode?: number },
  binding: KeyBinding,
  isMac: boolean = isMacPlatform(),
): boolean {
  if (binding.enabled === false) return false;
  if (event.isComposing || event.keyCode === 229) return false;
  if (!binding.allowInInput && isEditableElement(event.target)) return false;
  if (!matchesKeyOrCode(event, binding)) return false;

  const expectedMeta = binding.meta ?? (binding.mod ? isMac : false);
  const expectedCtrl = binding.ctrl ?? (binding.mod ? !isMac : false);
  const expectedShift = binding.shift ?? false;
  const expectedAlt = binding.alt ?? false;

  return (
    event.metaKey === expectedMeta &&
    event.ctrlKey === expectedCtrl &&
    event.shiftKey === expectedShift &&
    event.altKey === expectedAlt
  );
}
