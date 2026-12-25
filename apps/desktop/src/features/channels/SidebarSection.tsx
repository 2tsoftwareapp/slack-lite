import type { ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

interface SidebarSectionProps {
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export function SidebarSection({
  title,
  count,
  open,
  onToggle,
  children,
}: SidebarSectionProps) {
  return (
    <section className="mb-2.5">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between rounded-md px-2 py-1 text-[12px] font-medium text-[var(--sl-sidebar-text-muted)] transition-colors hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)]"
      >
        <span className="flex items-center gap-1">
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{title}</span>
        </span>
        <span className="font-mono text-[10px] opacity-75">{count}</span>
      </button>
      {open && <div className="mt-0.5 space-y-0.5">{children}</div>}
    </section>
  );
}
