import { type RefObject, useLayoutEffect, useRef } from "react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";

export function useProfileDialog(
  initialFocus: RefObject<HTMLElement | null>,
  onClose: () => void,
  priority: number,
) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement;
    // Native modality keeps background controls out of the focus order.
    dialog.showModal();
    initialFocus.current?.focus();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [initialFocus]);

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, priority, handler: onClose });
  return dialogRef;
}
