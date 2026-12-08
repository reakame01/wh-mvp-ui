import { Suspense } from "react";
import { MovementScreen } from "@/components/stock/movement-screen";

export default function StockMovementsPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <MovementScreen />
    </Suspense>
  );
}
