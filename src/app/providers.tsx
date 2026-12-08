import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import type { ReactNode } from "react";
import { queryClient } from "./query-client";

/** Providers for the logged-in area. Kept out of the website bundle. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* The devtools render nothing in production builds. */}
      <ReactQueryDevtools />
    </QueryClientProvider>
  );
}
