import { useEffect, useRef } from "react";
import { useAccessibilityStore } from "@/lib/accessibilityStore";
import { useAppStore } from "@/stores/useAppStore";

/**
 * Mounts WCAG ARIA live regions (polite + assertive) and a keyboard-focusable
 * "Skip to messages" link, announcing channel switches to screen readers.
 */
export function A11yLiveRegion() {
  const announcement = useAccessibilityStore((s) => s.announcement);
  const announce = useAccessibilityStore((s) => s.announce);
  const activeChannelId = useAppStore((s) => s.activeChannelId);
  const conversations = useAppStore((s) => s.conversations);
  const prevChannelRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeChannelId || activeChannelId === prevChannelRef.current) return;
    prevChannelRef.current = activeChannelId;
    const conv = conversations.find((c) => c.id === activeChannelId);
    if (conv) {
      announce(`Opened conversation ${conv.name}`);
    }
  }, [activeChannelId, conversations, announce]);

  return (
    <>
      <a
        href="#sl-main-messages"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-md focus:bg-[var(--sl-accent)] focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-[var(--sl-accent-fg)] focus:shadow-lg"
      >
        Skip to messages
      </a>

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-a11y-live-polite="true"
        className="sr-only"
      >
        {announcement?.politeness === "polite" ? announcement.text : ""}
      </div>

      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        data-a11y-live-assertive="true"
        className="sr-only"
      >
        {announcement?.politeness === "assertive" ? announcement.text : ""}
      </div>
    </>
  );
}
