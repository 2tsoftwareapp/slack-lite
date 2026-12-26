import type { KeyBinding, KeyEventType, KeyListenerTarget } from "./keys";
import { isMacPlatform, matchesKeyBinding } from "./matcher";

/**
 * Registers a single DOM keyboard event listener for one or more KeyBindings.
 * Returns a cleanup function that removes the listener.
 */
export function registerKeyListeners(
  getBindings: () => readonly KeyBinding[],
  options?: {
    target?: KeyListenerTarget | null;
    eventType?: KeyEventType;
    isMac?: boolean;
  },
): () => void {
  const target: KeyListenerTarget | null =
    options?.target !== undefined ? options.target : typeof window !== "undefined" ? window : null;
  if (!target) return () => {};

  const eventType = options?.eventType ?? "keydown";
  const isMac = options?.isMac ?? isMacPlatform();

  const onEvent: EventListener = (rawEvent) => {
    const event = rawEvent as KeyboardEvent;
    const bindings = getBindings();
    for (const binding of bindings) {
      if (matchesKeyBinding(event, binding, isMac)) {
        if (binding.preventDefault !== false) {
          event.preventDefault();
        }
        if (binding.stopPropagation) {
          event.stopPropagation();
        }
        binding.handler(event);
        break;
      }
    }
  };

  target.addEventListener(eventType, onEvent);
  return () => target.removeEventListener(eventType, onEvent);
}
