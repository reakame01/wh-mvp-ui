"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Sidebar } from "@/components/shell/sidebar";
import { TopBar } from "@/components/shell/top-bar";
import { NoPermissionPanel } from "@/components/shell/placeholder-page";
import { ROUTE_PERMISSIONS } from "@/components/shell/navigation";
import { SESSION_STORAGE_KEY, useSessionStore } from "@/stores/session-store";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useSessionStore((state) => state.user);
  const permissions = useSessionStore((state) => state.permissions);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted || pathname === "/sign-in") {
        return;
      }
      if (!readStoredRefreshToken()) {
        useSessionStore.getState().clearSession();
        router.replace("/sign-in");
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [pathname, router]);

  useEffect(() => {
    if (pathname === "/sign-in" || user) {
      return;
    }
    router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
  }, [pathname, router, user]);

  if (pathname === "/sign-in" || !user) {
    return (
      <>
        {pathname !== "/sign-in" && !user ? (
          <div className="fixed inset-0 z-40 grid place-items-center bg-light-surface font-body text-body-sm text-light-on-surface-variant">
            Redirecting to sign in…
          </div>
        ) : null}
        {children}
      </>
    );
  }

  const requiredPermission = ROUTE_PERMISSIONS[pathname];
  const denied =
    requiredPermission !== undefined && !permissions.includes(requiredPermission);

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 p-6">
          {denied ? <NoPermissionPanel /> : children}
        </main>
      </div>
    </div>
  );
}

function readStoredRefreshToken(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as {
      state?: { refreshToken?: string | null };
    };
    return parsed.state?.refreshToken ?? null;
  } catch {
    return null;
  }
}
