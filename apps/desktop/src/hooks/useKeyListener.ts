import { useEffect, useEffectEvent, type RefObject } from "react";
import {
  registerKeyListeners,
  type KeyBinding,
  type KeyEventType,
  type KeyListenerTarget,
} from "@/lib/keyboard";

interface UseKeyListenerOptions {
  target?: KeyListenerTarget | null;
  targetRef?: RefObject<KeyListenerTarget | null>;
  eventType?: KeyEventType;
  enabled?: boolean;
}

/**
 * Subscribe to multiple keyboard shortcuts with a single shared DOM listener,
 * using React 19 `useEffectEvent` so changing bindings never re-attaches listeners.
 */
export function useKeyBindings(
  bindings: readonly KeyBinding[],
  options?: UseKeyListenerOptions,
): void {
  const getBindings = useEffectEvent(() => bindings);
  const enabled = options?.enabled ?? true;
  const eventType = options?.eventType ?? "keydown";
  const target = options?.target;
  const targetRef = options?.targetRef;

  useEffect(() => {
    if (!enabled) return;
    const resolvedTarget = targetRef ? targetRef.current : target;
    if (targetRef && !resolvedTarget) return;
    return registerKeyListeners(getBindings, {
      target: resolvedTarget,
      eventType,
    });
  }, [enabled, eventType, target, targetRef]);
}

/**
 * Subscribe to a single keyboard shortcut.
 */
export function useKeyListener(
  binding: KeyBinding,
  options?: UseKeyListenerOptions,
): void {
  useKeyBindings([binding], options);
}
