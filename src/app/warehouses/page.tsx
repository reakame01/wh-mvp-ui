import { Suspense } from "react";
import { WarehouseScreen } from "@/components/master/warehouse-screen";

export default function WarehousesPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <WarehouseScreen />
    </Suspense>
  );
}
