import { Suspense } from "react";
import { PartyScreen } from "@/components/master/party-screen";

export default function SuppliersPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <PartyScreen kind="supplier" />
    </Suspense>
  );
}
