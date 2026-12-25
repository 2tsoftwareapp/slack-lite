import { useEffect, type RefObject } from "react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";

/**
 * Dismisses a popup, popover, dropdown, or modal when pressing Escape
 * (even while focused inside an input) or clicking outside `containerRef`.
 */
export function useDismissibleLayer(
  open: boolean,
  onClose: () => void,
  containerRef?: RefObject<HTMLElement | null>,
): void {
  useKeyListener(
    {
      key: KEYS.ESCAPE,
      allowInInput: true,
      enabled: open,
      handler: onClose,
    },
    { enabled: open },
  );

  useEffect(() => {
    if (!open || !containerRef) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [open, onClose, containerRef]);
}
