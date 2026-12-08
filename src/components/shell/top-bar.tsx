"use client";

import { LogOut, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/lib/api/client";
import { listEveryPage, listWarehouses, PICKER_PAGE_SIZE, type Warehouse } from "@/lib/api/master-data";
import { ALL_WAREHOUSES, useSessionStore } from "@/stores/session-store";

export function TopBar() {
  const router = useRouter();
  const user = useSessionStore((state) => state.user);
  const warehouseId = useSessionStore((state) => state.warehouseId);
  const setWarehouseId = useSessionStore((state) => state.setWarehouseId);
  const [pending, setPending] = useState(false);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseError, setWarehouseError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void listEveryPage((page) => listWarehouses({ page, pageSize: PICKER_PAGE_SIZE }))
      .then((rows) => {
        if (cancelled) {
          return;
        }
        setWarehouses(rows);
        const current = useSessionStore.getState().warehouseId;
        if (current !== ALL_WAREHOUSES && !rows.some((row) => row.id === current)) {
          setWarehouseId(ALL_WAREHOUSES);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWarehouseError("Could not load warehouses");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [setWarehouseId]);

  const onLogout = async () => {
    setPending(true);
    await signOut();
    router.replace("/sign-in");
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-light-outline-variant bg-light-surface-container-lowest px-6">
      <div className="flex items-center gap-3">
        <label
          htmlFor="warehouse-switcher"
          className="flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant"
        >
          <MapPin className="size-[18px]" aria-hidden="true" />
          <span>Warehouse</span>
        </label>
        <select
          id="warehouse-switcher"
          value={warehouseId}
          onChange={(event) => setWarehouseId(event.target.value)}
          className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-label text-label-lg text-light-on-surface focus:border-light-primary focus:ring-light-primary"
        >
          <option value={ALL_WAREHOUSES}>All warehouses</option>
          {warehouses.map((warehouse) => (
            <option key={warehouse.id} value={warehouse.id}>
              {warehouse.code} · {warehouse.name}
            </option>
          ))}
        </select>
        {warehouseError ? (
          <span role="alert" className="font-body text-body-sm text-light-error">
            {warehouseError}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-full bg-light-primary-tint font-label text-label-md text-light-on-primary-tint">
            <span>{initials(user?.fullName ?? "")}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-label text-label-lg text-light-on-surface">
              {user?.fullName ?? "Signed in"}
            </span>
            {user ? (
              <span
                role="status"
                className="inline-flex items-center rounded-sm bg-light-info-container px-2 py-0.5 font-mono text-mono-sm text-light-on-info-container"
              >
                {user.role.toUpperCase()}
              </span>
            ) : null}
          </div>
        </div>

        <div className="h-5 w-px bg-light-outline-variant" aria-hidden="true" />

        <button
          type="button"
          disabled={pending}
          onClick={() => void onLogout()}
          className="inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-light-on-surface-variant transition-colors duration-100 ease-out hover:bg-light-surface-container-low hover:text-light-on-surface focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:outline-none disabled:opacity-50"
        >
          <LogOut className="size-[18px]" aria-hidden="true" />
          <span className="font-label text-label-md">Log out</span>
        </button>
      </div>
    </header>
  );
}

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part.charAt(0).toUpperCase());
  return letters.join("") || "?";
}
