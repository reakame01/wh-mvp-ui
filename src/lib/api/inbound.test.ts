import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cancelPurchaseOrder,
  createGoodsReceipt,
  createPurchaseOrder,
  expectedAtFromDay,
  fetchSupplier,
  getGoodsReceipt,
  getPurchaseOrder,
  listGoodsReceipts,
  listPurchaseOrders,
  positiveDecimal,
  remainingQuantity,
  submitPurchaseOrder,
} from "@/lib/api/inbound";

function calls(status = 200) {
  const seen: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      seen.push({ url: String(url), init });
      return new Response(JSON.stringify({ id: "doc", data: [], meta: { totalPages: 1 } }), { status });
    }),
  );
  return seen;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("inbound quantities", () => {
  it("formats the remainder and a positive decimal", () => {
    expect(remainingQuantity("2", "1.5")).toBe("0.5000");
    expect(remainingQuantity("1", "2")).toBe("0.0000");
    expect(remainingQuantity("nope", "1")).toBeNull();
    expect(positiveDecimal("1.2")).toBe("1.2000");
    expect(positiveDecimal("0")).toBeNull();
    expect(positiveDecimal("-1")).toBeNull();
    expect(positiveDecimal("bad")).toBeNull();
  });

  it("accepts only an exact calendar day", () => {
    expect(expectedAtFromDay(" 2026-12-08 ")).toBe("2026-12-08T00:00:00.000Z");
    expect(expectedAtFromDay("2026-12-08T00:00:00.000Z")).toBeUndefined();
  });
});

describe("inbound requests", () => {
  it("lists, creates, submits, and cancels purchase orders and receipts", async () => {
    const seen = calls();
    await listPurchaseOrders({
      search: " po ",
      sort: "number:asc",
      status: "ORDERED",
      supplierId: "sup",
    });
    await listPurchaseOrders({ sort: "name:asc", status: "OPEN", search: " " });
    await getPurchaseOrder("po/1");
    await createPurchaseOrder({ supplierId: "sup", lines: [] }, "key-1");
    await submitPurchaseOrder("po/1");
    await cancelPurchaseOrder("po 1");
    await listGoodsReceipts({ purchaseOrderId: "po", sort: "default" });
    await getGoodsReceipt("gr/1");
    await createGoodsReceipt({ purchaseOrderId: "po", lines: [] }, "key-2");
    await fetchSupplier("sup/1");

    expect(seen[0].url).toContain("/backend/purchase-orders?");
    expect(seen[0].url).toContain("status=ORDERED");
    expect(seen[0].url).toContain("search=po");
    expect(seen[1].url).not.toContain("sort=");
    expect(seen[1].url).not.toContain("status=");
    expect(seen[2].url).toBe("/backend/purchase-orders/po%2F1");
    expect(new Headers(seen[3].init?.headers).get("Idempotency-Key")).toBe("key-1");
    expect(seen[4].url).toBe("/backend/purchase-orders/po%2F1/submit");
    expect(seen[5].url).toBe("/backend/purchase-orders/po%201/cancel");
    expect(seen[6].url).toContain("purchaseOrderId=po");
    expect(seen[6].url).not.toContain("sort=");
    expect(seen[7].url).toBe("/backend/goods-receipts/gr%2F1");
    expect(seen[8].url).toBe("/backend/goods-receipts");
    expect(seen[9].url).toBe("/backend/suppliers/sup%2F1");
  });

  it("returns null when the supplier cannot be read", async () => {
    calls(404);
    await expect(fetchSupplier("missing")).resolves.toBeNull();
  });
});
