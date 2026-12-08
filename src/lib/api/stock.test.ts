import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decimalToScaled,
  fetchLocation,
  fetchProduct,
  formatSignedDelta,
  getStockBalance,
  getStockMovement,
  isLowStock,
  linkedDocumentId,
  listStockBalances,
  listStockMovements,
  postAdjustment,
  reverseAdjustment,
  searchLocations,
  searchProducts,
  utcDayEnd,
  utcDayStart,
  type StockMovement,
} from "@/lib/api/stock";

const page = {
  data: [{ id: "row-1", productId: "p", locationId: "bin" }],
  meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
};

function calls(body: unknown = page) {
  const seen: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      seen.push({ url: String(url), init });
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
  return seen;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("stock decimals", () => {
  it("scales four decimal places and rejects anything else", () => {
    expect(decimalToScaled(" 1.2345 ")).toBe(BigInt(12345));
    expect(decimalToScaled("-1.5")).toBe(BigInt(-15000));
    expect(decimalToScaled("1.23456")).toBeNull();
    expect(decimalToScaled("")).toBeNull();
    expect(decimalToScaled("+1")).toBeNull();
  });

  it("compares on-hand with the reorder point", () => {
    expect(isLowStock("1.0000", "1.0000")).toBe(true);
    expect(isLowStock("1.0001", "1.0000")).toBe(false);
    expect(isLowStock("nope", "1.0000")).toBe(false);
  });

  it("prefixes only a positive delta", () => {
    expect(formatSignedDelta("1.0000")).toBe("+1.0000");
    expect(formatSignedDelta("0")).toBe("0");
    expect(formatSignedDelta("-1")).toBe("-1");
    expect(formatSignedDelta("nope")).toBe("nope");
  });

  it("bounds a calendar day in UTC and ignores a bad day", () => {
    expect(utcDayStart("2026-12-08 extra")).toBe("2026-12-08T00:00:00.000Z");
    expect(utcDayEnd("2026-12-08")).toBe("2026-12-08T23:59:59.999Z");
    expect(utcDayStart("08-12-2026")).toBeUndefined();
    expect(utcDayEnd("")).toBeUndefined();
  });
});

describe("stock requests", () => {
  it("drops invalid filters and sends low stock as true", async () => {
    const seen = calls();
    await listStockBalances({
      sort: "name:asc",
      productId: "  ",
      lowStock: true,
      warehouseId: "wh",
    });
    expect(seen[0].url).toBe("/backend/stock/balances?page=1&pageSize=20&warehouseId=wh&lowStock=true");

    await listStockMovements({
      sort: "createdAt:desc",
      type: "NOPE",
      reasonCode: "DAMAGED",
      createdFrom: "2026-12-08",
      createdTo: "not-a-day",
    });
    expect(seen[1].url).toContain("sort=createdAt%3Adesc");
    expect(seen[1].url).toContain("reasonCode=DAMAGED");
    expect(seen[1].url).toContain("createdFrom=2026-12-08T00%3A00%3A00.000Z");
    expect(seen[1].url).not.toContain("type=");
    expect(seen[1].url).not.toContain("createdTo=");
  });

  it("reads one balance or movement and links the first document id", async () => {
    const seen = calls({ id: "mov" });
    await getStockBalance("p/1", "bin 1");
    await getStockMovement("mov/1");
    expect(seen[0].url).toBe("/backend/stock/balances/p%2F1/bin%201");
    expect(seen[1].url).toBe("/backend/stock/movements/mov%2F1");
    expect(
      linkedDocumentId({
        goodsReceiptLineId: "gr",
        stockAllocationId: "alloc",
        stockTransferLineId: "tr",
      } as StockMovement),
    ).toBe("gr");
    expect(
      linkedDocumentId({
        goodsReceiptLineId: null,
        stockAllocationId: null,
        stockTransferLineId: "tr",
      } as StockMovement),
    ).toBe("tr");
  });

  it("posts a delta or a count and reverses without an idempotency header", async () => {
    const seen = calls({ id: "mov" });
    await postAdjustment(
      { productId: "p", locationId: "bin", reasonCode: "DAMAGED", quantityDelta: "-1.0000" },
      "key-1",
    );
    await postAdjustment(
      {
        productId: "p",
        locationId: "bin",
        reasonCode: "MISCOUNT",
        countedQuantity: "4.0000",
        note: "shelf",
      },
      "key-2",
    );
    await reverseAdjustment("mov/1", "undo");

    expect(JSON.parse(String(seen[0].init?.body))).toEqual({
      productId: "p",
      locationId: "bin",
      reasonCode: "DAMAGED",
      quantityDelta: "-1.0000",
    });
    expect(new Headers(seen[0].init?.headers).get("Idempotency-Key")).toBe("key-1");
    expect(JSON.parse(String(seen[1].init?.body)).countedQuantity).toBe("4.0000");
    expect(seen[2].url).toBe("/backend/stock/adjustments/mov%2F1/reversal");
    expect(new Headers(seen[2].init?.headers).get("Idempotency-Key")).toBeNull();
    expect(JSON.parse(String(seen[2].init?.body))).toEqual({ note: "undo" });
  });

  it("returns null when a product or bin cannot be read", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 404 })));
    await expect(fetchProduct("missing")).resolves.toBeNull();
    await expect(fetchLocation("missing")).resolves.toBeNull();
  });

  it("searches products and bins with the picker page", async () => {
    const seen = calls();
    await searchProducts("  bolt ");
    await searchLocations("  ", "wh");
    expect(seen[0].url).toContain("/backend/products?");
    expect(seen[0].url).toContain("pageSize=100");
    expect(seen[0].url).toContain("sort=sku%3Aasc");
    expect(seen[0].url).toContain("search=bolt");
    expect(seen[1].url).toContain("/backend/locations?");
    expect(seen[1].url).toContain("warehouseId=wh");
    expect(seen[1].url).not.toContain("search=");
  });

  it("sends a trimmed bin search and omits a blank product search", async () => {
    const seen = calls();
    await searchProducts("   ");
    await searchLocations(" bin ", undefined);
    expect(seen[0].url).not.toContain("search=");
    expect(seen[1].url).toContain("search=bin");
    expect(seen[1].url).not.toContain("warehouseId=");
  });
});
