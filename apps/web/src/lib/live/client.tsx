"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api/schema";
import { LIVE } from "@/lib/api/mode";

/** Asking again can't help with these; after a time limit (20 s each) only once more, so a wait ends in under a minute
 *  (B169). Reads only: a write is never sent again by itself. */
export function retryRead(failures: number, e: unknown): boolean {
  const code = e instanceof ApiError ? e.code : "";
  if (["unauthorized", "not_found", "forbidden"].includes(code)) return false;
  return failures < (code === "timeout" ? 1 : 2);
}

/** One cache for the whole app, in memory only (personal data never goes to localStorage in live mode). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // B169: ask even when the browser says "offline" (in-app browsers get it wrong, and a paused query never ends);
      // "always" turns off the refetch when the connection is back, so that is asked for again here.
      networkMode: "always",
      refetchOnReconnect: true,
      retry: retryRead,
    },
  },
});

export function LiveProvider({ children }: { children: ReactNode }) {
  return LIVE ? <QueryClientProvider client={queryClient}>{children}</QueryClientProvider> : children;
}
