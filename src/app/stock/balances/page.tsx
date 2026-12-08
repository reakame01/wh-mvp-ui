import { Suspense } from "react";
import { BalanceScreen } from "@/components/stock/balance-screen";

export default function StockBalancesPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <BalanceScreen />
    </Suspense>
  );
}
