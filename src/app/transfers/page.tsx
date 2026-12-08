import { Suspense } from "react";
import { TransferList } from "@/components/transfer/transfer-list";

export default function TransfersPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <TransferList />
    </Suspense>
  );
}
