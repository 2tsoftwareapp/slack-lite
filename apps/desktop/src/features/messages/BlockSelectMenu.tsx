import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, MoreHorizontal } from "lucide-react";
import { useAnchoredPosition } from "@/hooks/useAnchoredPosition";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import type { BlockActionOption } from "@/types";

interface BlockSelectMenuProps {
  actionId: string;
  kind: "static_select" | "overflow";
  placeholder: string;
  options: BlockActionOption[];
  selectedValue: string | null;
  disabled?: boolean;
  onSelect: (value: string) => void;
}

/** Portal-anchored Slack-styled dropdown for Block Kit static_select & overflow menus. */
export function BlockSelectMenu({
  actionId,
  kind,
  placeholder,
  options,
  selectedValue,
  disabled,
  onSelect,
}: BlockSelectMenuProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const menuHeight = Math.min(224, Math.max(44, options.length * 32 + 12));
  const coords = useAnchoredPosition({
    anchorRef: open ? triggerRef : undefined,
    width: 192,
    height: menuHeight,
    align: "left",
    position: "bottom",
  });

  useKeyListener(
    { key: KEYS.ESCAPE, allowInInput: true, handler: () => setOpen(false) },
    { enabled: open },
  );

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const currentLabel = options.find((o) => o.value === selectedValue)?.text ?? placeholder;

  const menu =
    open && coords ? (
      <div
        ref={menuRef}
        data-block-select-menu={actionId}
        style={{ position: "fixed", top: coords.top, left: coords.left, minWidth: 192 }}
        className="z-[120] max-h-56 overflow-y-auto rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] py-1 shadow-xl"
      >
        {options.map((opt) => {
          const active = kind === "static_select" && opt.value === selectedValue;
          return (
            <button
              key={opt.value}
              type="button"
              data-block-option={opt.value}
              onClick={() => {
                setOpen(false);
                onSelect(opt.value);
              }}
              className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <span className="truncate">{opt.text}</span>
              {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--sl-link)]" />}
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <div className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        data-block-select={actionId}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
      >
        {kind === "overflow" ? (
          <MoreHorizontal className="h-3.5 w-3.5" />
        ) : (
          <>
            <span className="max-w-44 truncate">{currentLabel}</span>
            <ChevronDown className="h-3 w-3 shrink-0 text-[var(--sl-text-muted)]" />
          </>
        )}
      </button>
      {menu && typeof document !== "undefined" ? createPortal(menu, document.body) : menu}
    </div>
  );
}
