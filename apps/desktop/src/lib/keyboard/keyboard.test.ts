import { describe, expect, test } from "bun:test";
import {
  createNumberShortcutBindings,
  defineCommand,
  formatShortcut,
  KEYS,
  type KeyBinding,
  type KeyListenerTarget,
  matchesKeyBinding,
  registerKeyListeners,
} from "./index";

function makeKeyEvent(overrides: Partial<KeyboardEvent> & { key: string }): KeyboardEvent {
  let prevented = false;
  return {
    key: overrides.key,
    code: overrides.code ?? "",
    ctrlKey: overrides.ctrlKey ?? false,
    metaKey: overrides.metaKey ?? false,
    shiftKey: overrides.shiftKey ?? false,
    altKey: overrides.altKey ?? false,
    isComposing: overrides.isComposing ?? false,
    target: overrides.target ?? null,
    preventDefault: () => {
      prevented = true;
    },
    stopPropagation: () => {},
    get defaultPrevented() {
      return prevented;
    },
  } as unknown as KeyboardEvent;
}

function createMockTarget() {
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  const target: KeyListenerTarget = {
    addEventListener: (type, fn) => {
      const set = listeners.get(type) ?? new Set();
      set.add(fn);
      listeners.set(type, set);
    },
    removeEventListener: (type, fn) => {
      listeners.get(type)?.delete(fn);
    },
  };
  const dispatch = (event: KeyboardEvent, type = "keydown") => {
    for (const fn of listeners.get(type) ?? []) {
      if (typeof fn === "function") fn(event);
    }
  };
  return { target, listeners, dispatch };
}

describe("keyListener common utilities", () => {
  test("matches platform mod key on macOS vs Windows/Linux", () => {
    const binding: KeyBinding = { key: KEYS.K, mod: true, handler: () => {} };

    expect(matchesKeyBinding(makeKeyEvent({ key: "k", metaKey: true }), binding, true)).toBe(true);
    expect(matchesKeyBinding(makeKeyEvent({ key: "K", metaKey: true }), binding, true)).toBe(true);
    expect(matchesKeyBinding(makeKeyEvent({ key: "k", ctrlKey: true }), binding, true)).toBe(false);

    expect(matchesKeyBinding(makeKeyEvent({ key: "k", ctrlKey: true }), binding, false)).toBe(true);
    expect(matchesKeyBinding(makeKeyEvent({ key: "k", metaKey: true }), binding, false)).toBe(
      false,
    );
  });

  test("ignores editable targets unless allowInInput is true", () => {
    const inputTarget = { tagName: "INPUT", isContentEditable: false } as unknown as EventTarget;
    const event = makeKeyEvent({ key: KEYS.ESCAPE, target: inputTarget });

    expect(matchesKeyBinding(event, { key: KEYS.ESCAPE, handler: () => {} }, true)).toBe(false);
    expect(
      matchesKeyBinding(event, { key: KEYS.ESCAPE, allowInInput: true, handler: () => {} }, true),
    ).toBe(true);
  });

  test("createNumberShortcutBindings covers Alt+number (macOS Option chars), Ctrl+number, and Cmd+number", () => {
    const { target, dispatch } = createMockTarget();
    const visited: number[] = [];

    const bindings = createNumberShortcutBindings({
      count: 4,
      modifiers: [{ alt: true }, { ctrl: true }, { mod: true }],
      allowInInput: true,
      onSelect: (index) => visited.push(index),
    });

    const unsub = registerKeyListeners(() => bindings, { target, isMac: true });

    // macOS Option+1 sends key="¡" with code="Digit1"
    dispatch(makeKeyEvent({ key: "¡", code: "Digit1", altKey: true }));
    // Ctrl+2
    dispatch(makeKeyEvent({ key: "2", code: "Digit2", ctrlKey: true }));
    // Cmd+3
    dispatch(makeKeyEvent({ key: "3", code: "Digit3", metaKey: true }));
    // Alt+Numpad4
    dispatch(makeKeyEvent({ key: "4", code: "Numpad4", altKey: true }));
    // Out-of-range workspace 5 should not fire
    dispatch(makeKeyEvent({ key: "5", code: "Digit5", ctrlKey: true }));

    expect(visited).toEqual([0, 1, 2, 3]);
    unsub();
  });

  test("defineCommand expands multiple shortcut combos for one handler", () => {
    const { target, dispatch } = createMockTarget();
    let triggered = 0;

    const bindings = defineCommand({
      combos: [
        { key: KEYS.K, mod: true },
        { key: KEYS.K, alt: true },
      ],
      handler: () => {
        triggered += 1;
      },
    });

    const unsub = registerKeyListeners(() => bindings, { target, isMac: true });
    dispatch(makeKeyEvent({ key: "k", metaKey: true }));
    dispatch(makeKeyEvent({ key: "k", altKey: true }));

    expect(triggered).toBe(2);
    unsub();
  });

  test("registerKeyListeners dispatches, prevents default, and unsubscribes cleanly", () => {
    const { target, listeners, dispatch } = createMockTarget();

    let count = 0;
    const unsub = registerKeyListeners(
      () => [
        {
          key: KEYS.K,
          mod: true,
          handler: () => {
            count += 1;
          },
        },
      ],
      { target, isMac: true },
    );

    const evt = makeKeyEvent({ key: "k", metaKey: true });
    dispatch(evt);
    expect(count).toBe(1);
    expect(evt.defaultPrevented).toBe(true);

    unsub();
    expect(listeners.get("keydown")?.size).toBe(0);
  });

  test("only the highest-priority Escape handler runs, regardless of registration order", () => {
    const { target, dispatch } = createMockTarget();
    const calls: string[] = [];
    const layer = (name: string, priority?: number) =>
      registerKeyListeners(
        () => [
          {
            key: KEYS.ESCAPE,
            priority,
            allowInInput: true,
            handler: () => calls.push(name),
          },
        ],
        { target },
      );
    const closeGlobal = layer("global");
    const closeModal = layer("modal", 2);
    const closeDrawer = layer("drawer", 1);
    const closeMenu = layer("menu", 3);
    const escape = () => dispatch(makeKeyEvent({ key: KEYS.ESCAPE, target: new EventTarget() }));

    escape();
    expect(calls).toEqual(["menu"]);
    closeMenu();
    escape();
    expect(calls).toEqual(["menu", "modal"]);
    closeModal();
    escape();
    expect(calls).toEqual(["menu", "modal", "drawer"]);
    closeDrawer();
    escape();
    expect(calls).toEqual(["menu", "modal", "drawer", "global"]);
    closeGlobal();
  });

  test("formats platform-native shortcut badges", () => {
    expect(formatShortcut({ key: KEYS.K, mod: true }, true)).toBe("⌘K");
    expect(formatShortcut({ key: KEYS.K, mod: true }, false)).toBe("Ctrl+K");
    expect(formatShortcut({ key: "1", alt: true }, true)).toBe("⌥1");
    expect(formatShortcut({ key: "1", ctrl: true }, true)).toBe("⌃1");
    expect(formatShortcut({ key: KEYS.R, mod: true, shift: true }, true)).toBe("⇧⌘R");
    expect(formatShortcut({ key: KEYS.ESCAPE }, true)).toBe("Esc");
  });
});
