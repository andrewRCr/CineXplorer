import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Provider } from "@/components/core/chakra/provider";
import { Toaster, PriorityToaster } from "@/components/core/chakra/toaster";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import { QueryDevtoolsToggle } from "@/components/core/QueryDevtoolsToggle";
import { initConsoleCapture } from "@/services/consoleCapture";
import { prefetchHomeFilm } from "@/lib/prefetchHomeFilm";
import { queryClient } from "@/lib/queryClient";
import { registerPreloadRecovery } from "@/utilities/preloadRecovery";
import App from "./App.tsx";

// the entry URL includes Vite's content hash in production
registerPreloadRecovery(import.meta.url);

// disable browser's native scroll restoration - we handle this manually
// for virtualized grids with sessionStorage-based position persistence.
// must be set before React mounts to prevent race with browser restoration.
if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

initConsoleCapture();
void prefetchHomeFilm(queryClient, window.location);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Provider>
        <App />
        <Toaster />
        <PriorityToaster />
        <LiveAnnouncer />
      </Provider>
      <QueryDevtoolsToggle />
    </QueryClientProvider>
  </StrictMode>,
);
