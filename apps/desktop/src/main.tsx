import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import { queryClient } from "@/lib/queryClient";
import { useAppStore } from "@/stores/useAppStore";
import {
  applyTheme,
  applyUiZoom,
  getOsPrefersDark,
  loadSavedCustomSidebarTheme,
  loadSavedThemeId,
  loadSavedThemeSyncMode,
  loadSavedUiZoom,
  resolveThemeForOs,
  subscribeOsColorScheme,
} from "@/theme";
import "@/index.css";

const initialTheme = resolveThemeForOs(
  loadSavedThemeSyncMode(),
  loadSavedThemeId(),
  getOsPrefersDark(),
);
applyTheme(initialTheme, loadSavedCustomSidebarTheme());
applyUiZoom(loadSavedUiZoom());
subscribeOsColorScheme((prefersDark) => {
  useAppStore.getState().syncThemeWithOs(prefersDark);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
