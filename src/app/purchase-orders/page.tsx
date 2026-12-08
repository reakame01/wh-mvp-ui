import { Suspense } from "react";
import { PurchaseOrderList } from "@/components/inbound/purchase-order-list";

export default function PurchaseOrdersPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <PurchaseOrderList />
    </Suspense>
  );
}
