import { useLayoutEffect, useState, type RefObject } from "react";

interface AnchoredPositionOptions {
  anchorRef?: RefObject<HTMLElement | null>;
  width: number;
  height: number;
  align: "left" | "right";
  position: "top" | "bottom";
}

/** Computes viewport-clamped `position: fixed` coordinates for portal popovers. */
export function useAnchoredPosition({
  anchorRef,
  width,
  height,
  align,
  position,
}: AnchoredPositionOptions): { top: number; left: number } | null {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    const anchor = anchorRef?.current;
    if (!anchor) return;
    const update = () => {
      const rect = anchor.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left = align === "right" ? rect.right - width : rect.left;
      left = Math.max(8, Math.min(left, vw - width - 8));

      const preferTop =
        position === "top" || (rect.bottom + height + 8 > vh && rect.top > height);
      let top = preferTop ? rect.top - height - 6 : rect.bottom + 6;
      top = Math.max(8, Math.min(top, vh - height - 8));
      setCoords({ top, left });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [align, anchorRef, height, position, width]);

  return coords;
}
