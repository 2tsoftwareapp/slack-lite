import type { KeyBinding, KeyEventType, KeyListenerTarget } from "./keys";
import { isMacPlatform, matchesKeyBinding } from "./matcher";

type Subscription = { getBindings: () => readonly KeyBinding[]; isMac: boolean };
type Listener = { subscriptions: Set<Subscription>; onEvent: EventListener };
const listeners = new WeakMap<KeyListenerTarget, Map<KeyEventType, Listener>>();

function invokeBinding(event: KeyboardEvent, binding: KeyBinding) {
  if (binding.preventDefault !== false) event.preventDefault();
  if (binding.stopPropagation || binding.priority !== undefined) event.stopPropagation();
  binding.handler(event);
}

function dispatch(event: KeyboardEvent, subscriptions: Set<Subscription>) {
  let owner: KeyBinding | undefined;
  for (const { getBindings, isMac } of subscriptions) {
    for (const binding of getBindings()) {
      if (
        binding.priority !== undefined &&
        binding.priority >= (owner?.priority ?? -Infinity) &&
        matchesKeyBinding(event, binding, isMac)
      ) {
        owner = binding;
      }
    }
  }
  if (owner) {
    invokeBinding(event, owner);
    return;
  }

  for (const { getBindings, isMac } of [...subscriptions]) {
    const binding = getBindings().find((entry) => matchesKeyBinding(event, entry, isMac));
    if (binding) invokeBinding(event, binding);
  }
}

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

  let events = listeners.get(target);
  if (!events) {
    events = new Map();
    listeners.set(target, events);
  }
  let listener = events.get(eventType);
  if (!listener) {
    const subscriptions = new Set<Subscription>();
    const onEvent: EventListener = (event) => dispatch(event as KeyboardEvent, subscriptions);
    listener = { subscriptions, onEvent };
    events.set(eventType, listener);
    target.addEventListener(eventType, onEvent);
  }

  const { subscriptions, onEvent } = listener;
  const subscription = { getBindings, isMac };
  subscriptions.add(subscription);
  return () => {
    if (!subscriptions.delete(subscription) || subscriptions.size > 0) return;
    events.delete(eventType);
    target.removeEventListener(eventType, onEvent);
  };
}
