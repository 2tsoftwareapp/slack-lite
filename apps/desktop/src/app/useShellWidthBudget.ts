import { useCallback, useState } from "react";

const MIN_CONVERSATION_WIDTH = 360;
const MIN_AUXILIARY_WIDTH = 240;
const DEFAULT_SPLIT_WIDTH = 440;
const DEFAULT_THREAD_WIDTH = 400;

export const sidebarMaxWidthWithAuxiliary = `calc(100% - ${MIN_CONVERSATION_WIDTH + MIN_AUXILIARY_WIDTH}px)`;

export function getShellWidthBudget(conversationRowWidth: number, hasThread: boolean) {
  const auxiliaryMaxWidth = Math.max(0, conversationRowWidth - MIN_CONVERSATION_WIDTH);
  return {
    auxiliaryMaxWidth,
    showSplit: !hasThread || auxiliaryMaxWidth >= DEFAULT_SPLIT_WIDTH + DEFAULT_THREAD_WIDTH,
  };
}

export function useShellWidthBudget(hasThread: boolean) {
  const [rowWidth, setRowWidth] = useState(0);
  const conversationRowRef = useCallback((row: HTMLDivElement | null) => {
    if (!row) return;
    const updateWidth = () => setRowWidth(row.clientWidth);
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  return { conversationRowRef, ...getShellWidthBudget(rowWidth, hasThread) };
}
