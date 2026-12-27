import { type RefObject, useLayoutEffect, useState } from "react";

export function useMessageMenuPosition(
  menuRef: RefObject<HTMLDivElement | null>,
  anchorRef?: RefObject<HTMLElement | null>,
  point?: { x: number; y: number } | null,
) {
  const [pos, setPos] = useState<{ top: number; left: number; flipped: boolean }>({
    top: point?.y ?? 0,
    left: point?.x ?? 0,
    flipped: false,
  });

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;

    let anchorX = point?.x ?? 0;
    let anchorBottom = point?.y ?? 0;
    let anchorTop = point?.y ?? 0;
    let alignRight = false;

    if (anchorRef?.current) {
      const a = anchorRef.current.getBoundingClientRect();
      anchorX = a.right;
      anchorBottom = a.bottom + 4;
      anchorTop = a.top - 4;
      alignRight = true;
    }

    const leftRaw = alignRight ? anchorX - rect.width : anchorX;
    const left = Math.max(margin, Math.min(leftRaw, vw - rect.width - margin));
    const shouldFlip = anchorBottom + rect.height + margin > vh;
    const top = shouldFlip
      ? Math.max(margin, anchorTop - rect.height)
      : Math.min(anchorBottom, vh - rect.height - margin);

    setPos({ top, left, flipped: shouldFlip });
  }, [menuRef, anchorRef, point]);

  return pos;
}
