import { Suspense } from "react";
import { AdjustmentScreen } from "@/components/stock/adjustment-screen";

export default function AdjustmentsPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <AdjustmentScreen />
    </Suspense>
  );
}
