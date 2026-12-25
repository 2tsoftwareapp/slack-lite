import { Archive, Cloud, Database, type LucideIcon } from "lucide-react";
import type { SearchKind } from "@/lib/searchHits";

export interface SearchKindMeta {
  label: string;
  description: string;
  /** CSS custom property (defined in index.css) holding the kind's accent color. */
  color: string;
  icon: LucideIcon;
}

export const KIND_META: Record<SearchKind, SearchKindMeta> = {
  official: {
    label: "Official",
    description: "Returned by Slack search",
    color: "var(--sl-search-official)",
    icon: Cloud,
  },
  local: {
    label: "Local",
    description: "Only in your local archive",
    color: "var(--sl-search-local)",
    icon: Database,
  },
  archive: {
    label: "Archive",
    description: "Local-only and older than Slack's 90-day limit",
    color: "var(--sl-search-archive)",
    icon: Archive,
  },
};
