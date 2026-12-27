import { Check, ChevronDown, Globe, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";

interface TimezoneDropdownProps {
  options: Array<{ id: string; label: string }>;
  value: string;
  onChange: (tz: string) => void;
  onOpenChange?: (open: boolean) => void;
}

/** Custom Slack-styled searchable timezone dropdown (no native <select>). */
export function TimezoneDropdown({
  options,
  value,
  onChange,
  onOpenChange,
}: TimezoneDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  const setOpenState = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  useKeyListener({
    key: KEYS.ESCAPE,
    allowInInput: true,
    enabled: open,
    handler: () => setOpenState(false),
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpenState(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const selected = options.find((o) => o.id === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.id.toLowerCase().includes(q) || o.label.toLowerCase().includes(q),
    );
  }, [options, query]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        data-edit-profile-tz-btn="true"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpenState(!open);
          setQuery("");
        }}
        className="flex w-full items-center justify-between gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-left text-xs text-[var(--sl-text-primary)] hover:border-[var(--sl-link)]/70 focus:border-[var(--sl-link)] focus:outline-none"
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
          <span className="truncate">{selected?.label ?? (value || "Select timezone")}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          data-edit-profile-tz-menu="true"
          className="absolute bottom-full left-0 right-0 z-40 mb-1 overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] shadow-xl"
        >
          <div className="relative border-b border-[var(--sl-canvas-border)] p-1.5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--sl-text-muted)]" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter timezones..."
              className="w-full rounded bg-[var(--sl-canvas-bg)] py-1 pl-7 pr-2 text-[11px] text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:outline-none"
            />
          </div>
          <div className="max-h-44 overflow-y-auto p-1">
            {filtered.map((opt) => {
              const active = opt.id === value;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-tz-option={opt.id}
                  onClick={() => {
                    onChange(opt.id);
                    setOpenState(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs ${
                    active
                      ? "bg-[var(--sl-canvas-hover)] font-medium text-[var(--sl-text-primary)]"
                      : "text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--sl-link)]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
