import { afterEach, describe, expect, it, vi } from "vitest";
import {
  availableAtBin,
  cancelTransfer,
  classifyQuantity,
  createTransfer,
  dispatchTransfer,
  fetchWarehouse,
  getTransfer,
  listTransfers,
  receiveTransfer,
} from "@/lib/api/transfer";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("transfer quantity", () => {
  it("classifies blank, zero, decimal, and a padded quantity", () => {
    expect(classifyQuantity(" ")).toEqual({ kind: "blank" });
    expect(classifyQuantity("0")).toEqual({ kind: "zero" });
    expect(classifyQuantity("nope")).toEqual({ kind: "decimal" });
    expect(classifyQuantity("100000000000000")).toEqual({ kind: "decimal" });
    expect(classifyQuantity("2")).toEqual({ kind: "ok", quantity: "2.0000" });
    expect(classifyQuantity("-0.0001")).toEqual({ kind: "zero" });
    expect(classifyQuantity("99999999999999.9999")).toMatchObject({ kind: "ok" });
  });
});

describe("transfer requests", () => {
  it("sends both warehouse ids and each transfer action", async () => {
    const seen: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        seen.push({ url: String(url), init });
        return new Response(
          JSON.stringify({
            id: "tr",
            data: [{ productId: "p", locationId: "bin", available: "3.0000" }],
            meta: { totalPages: 1 },
          }),
          { status: 200 },
        );
      }),
    );
    await listTransfers({
      fromWarehouseId: "from",
      toWarehouseId: "to",
      status: "IN_TRANSIT",
      sort: "number:asc",
      productId: "p",
      search: " tr ",
    });
    await listTransfers({ status: "OPEN", sort: "default", search: " " });
    await getTransfer("tr/1");
    await createTransfer(
      { fromWarehouseId: "from", toWarehouseId: "to", lines: [] },
      "key",
    );
    await dispatchTransfer("tr/1");
    await receiveTransfer("tr/1");
    await cancelTransfer("tr 1");
    await fetchWarehouse("w/1");
    await expect(availableAtBin("p", "bin")).resolves.toBe("3.0000");
    await expect(availableAtBin("other", "bin")).resolves.toBe("0.0000");

    expect(seen[0].url).toContain("fromWarehouseId=from");
    expect(seen[0].url).toContain("toWarehouseId=to");
    expect(seen[0].url).toContain("status=IN_TRANSIT");
    expect(seen[1].url).not.toContain("status=");
    expect(seen[4].url).toBe("/backend/transfers/tr%2F1/dispatch");
    expect(seen[5].url).toBe("/backend/transfers/tr%2F1/receive");
    expect(seen[6].url).toBe("/backend/transfers/tr%201/cancel");
    expect(new Headers(seen[3].init?.headers).get("Idempotency-Key")).toBe("key");
  });

  it("returns null when the warehouse cannot be read", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 404 })));
    await expect(fetchWarehouse("missing")).resolves.toBeNull();
  });
});
