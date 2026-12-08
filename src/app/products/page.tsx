import { Suspense } from "react";
import { ProductScreen } from "@/components/master/product-screen";

export default function ProductsPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <ProductScreen />
    </Suspense>
  );
}
