import { describe, expect, it } from "vitest";
import { collectSalesOrderLines, SALES_ORDER_DRAFT_REQUIRED } from "@/lib/sales-order-draft";

const line = {
  productId: "p1",
  productActive: true as boolean | null,
  quantity: "1.2",
};

describe("collectSalesOrderLines", () => {
  it("keeps a positive quantity and skips a blank row", () => {
    const result = collectSalesOrderLines([
      { productId: "", productActive: null, quantity: " " },
      { ...line, quantity: " " },
      line,
    ]);
    expect(result).toEqual({ ok: true, lines: [{ productId: "p1", orderedQty: "1.2000" }] });
  });

  it("rejects an empty draft, a bad quantity, a duplicate, and an inactive product", () => {
    expect(collectSalesOrderLines([])).toEqual({ ok: false, message: SALES_ORDER_DRAFT_REQUIRED });
    expect(collectSalesOrderLines([{ productId: "", productActive: null, quantity: "1" }])).toEqual({
      ok: false,
      message: SALES_ORDER_DRAFT_REQUIRED,
    });
    expect(collectSalesOrderLines([{ ...line, quantity: "nope" }]).ok).toBe(false);
    expect(collectSalesOrderLines([{ ...line, quantity: "0" }])).toMatchObject({
      message: "orderedQty must be greater than zero",
    });
    expect(collectSalesOrderLines([{ ...line, productActive: false }])).toMatchObject({
      message: "Cannot order an inactive product",
    });
    expect(collectSalesOrderLines([line, { ...line }])).toMatchObject({
      message: "productId must be unique on a sales order",
    });
  });

  it("accepts a product whose active flag is still unknown", () => {
    expect(collectSalesOrderLines([{ ...line, productActive: null }])).toMatchObject({ ok: true });
  });
});
