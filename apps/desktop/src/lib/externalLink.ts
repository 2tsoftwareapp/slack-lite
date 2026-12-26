import { tauriApi } from "@/services/tauri";

const EXTERNAL_SCHEME_RE = /^(https?:|mailto:)/i;

export function isExternalHref(href: string | null | undefined): boolean {
  if (!href) return false;
  return EXTERNAL_SCHEME_RE.test(href.trim());
}

/**
 * Opens an external http(s)/mailto link in the OS default browser via Tauri IPC.
 * Falls back to `window.open` when running outside the Tauri desktop shell (e.g. Vite dev in browser).
 */
export async function openExternalUrl(href: string): Promise<void> {
  const trimmed = href.trim();
  if (!isExternalHref(trimmed)) return;
  try {
    await tauriApi.openExternalUrl(trimmed);
  } catch {
    if (typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window)) {
      window.open(trimmed, "_blank", "noopener,noreferrer");
    }
  }
}
