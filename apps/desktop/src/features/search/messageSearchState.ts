import type { AsyncState } from "@/lib/asyncState";

export function getMessageSearchState(
  local: AsyncState["status"],
  live: AsyncState["status"],
  resultCount: number,
) {
  if (resultCount > 0) return "results";
  if (local === "loading" || live === "loading") return "loading";
  if (local === "error" || live === "error") return "error";
  return "empty";
}
