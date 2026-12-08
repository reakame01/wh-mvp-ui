import { Suspense } from "react";
import { CategoryScreen } from "@/components/master/category-screen";

export default function CategoriesPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <CategoryScreen />
    </Suspense>
  );
}
