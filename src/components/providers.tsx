"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { restoreSession } from "@/lib/api/client";
import { ToastViewport } from "@/components/ui/toast";
import { useSessionStore } from "@/stores/session-store";

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <SessionRestore>{children}</SessionRestore>
    </QueryClientProvider>
  );
}

function SessionRestore({ children }: { children: ReactNode }) {
  const status = useSessionStore((state) => state.status);

  useEffect(() => {
    const start = () => {
      if (useSessionStore.getState().status !== "idle") {
        return;
      }
      useSessionStore.getState().setStatus("restoring");
      void restoreSession().finally(() => {
        useSessionStore.getState().setStatus("ready");
      });
    };
    const unsubscribe = useSessionStore.persist.onFinishHydration(start);
    if (useSessionStore.persist.hasHydrated()) {
      start();
    }
    return unsubscribe;
  }, []);

  if (status !== "ready") {
    return (
      <>
        <div className="fixed inset-0 z-40 grid place-items-center bg-light-surface font-body text-body-sm text-light-on-surface-variant">
          Restoring session…
        </div>
        {children}
      </>
    );
  }

  return (
    <>
      {children}
      <ToastViewport />
    </>
  );
}
