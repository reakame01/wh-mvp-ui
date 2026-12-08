import { describe, expect, it } from "vitest";
import {
  lowStockHref,
  lowStockRowHref,
  missingCostChip,
  movementRowHref,
  movementsHref,
  purchaseOrderHref,
  quantityClass,
  salesOrderHref,
  transferHref,
} from "@/lib/dashboard-links";

describe("dashboard links", () => {
  it("builds document links without mixing warehouse filters", () => {
    expect(purchaseOrderHref("ORDERED")).toBe("/purchase-orders?poStatus=ORDERED");
    expect(salesOrderHref("CONFIRMED", undefined)).toBe("/sales-orders?soStatus=CONFIRMED");
    expect(salesOrderHref("CONFIRMED", "wh 1")).toBe(
      "/sales-orders?soStatus=CONFIRMED&warehouseId=wh+1",
    );
    expect(transferHref("IN_TRANSIT")).toBe("/transfers?trStatus=IN_TRANSIT");
  });

  it("builds stock links and colors a quantity", () => {
    expect(lowStockHref()).toBe("/stock/balances?lowStock=true");
    expect(lowStockRowHref("p/1")).toBe("/stock/balances?lowStock=true&productId=p%2F1");
    expect(movementsHref()).toBe("/stock/movements");
    expect(movementRowHref("m 1")).toBe("/stock/movements?movementId=m%201");
    expect(quantityClass("-1.0000")).toBe("text-light-error");
    expect(quantityClass("0.00")).toBe("text-light-on-surface");
    expect(quantityClass("1.0000")).toBe("text-light-secondary");
  });

  it("hides the missing-cost chip when the count is zero", () => {
    expect(missingCostChip(0)).toBeNull();
    expect(missingCostChip(2)).toBe("2 products with stock but no standard cost.");
    expect(missingCostChip(-1)).toBeNull();
    expect(quantityClass("0")).toBe("text-light-on-surface");
    expect(quantityClass("-0")).toBe("text-light-error");
  });
});
