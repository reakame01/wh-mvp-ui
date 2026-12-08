import { Suspense } from "react";
import { SalesOrderList } from "@/components/outbound/sales-order-list";

export default function SalesOrdersPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <SalesOrderList />
    </Suspense>
  );
}
