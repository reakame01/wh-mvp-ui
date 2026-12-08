import { Suspense } from "react";
import { GoodsReceiptList } from "@/components/inbound/goods-receipt-list";

export default function GoodsReceiptsPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <GoodsReceiptList />
    </Suspense>
  );
}
