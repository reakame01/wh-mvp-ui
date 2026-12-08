import { afterEach, describe, expect, it, vi } from "vitest";
import {
  allocateSalesOrder,
  availableInWarehouse,
  cancelSalesOrder,
  classifyOrderedQty,
  confirmSalesOrder,
  createSalesOrder,
  fetchCustomer,
  fetchWarehouse,
  getPickList,
  getSalesOrder,
  listSalesOrders,
  pickSalesOrder,
  requestedShipAtFromDay,
  shipSalesOrder,
} from "@/lib/api/outbound";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ordered quantity", () => {
  it("classifies blank, zero, decimal, and a padded quantity", () => {
    expect(classifyOrderedQty("  ")).toEqual({ kind: "blank" });
    expect(classifyOrderedQty("0")).toEqual({ kind: "zero" });
    expect(classifyOrderedQty("-1")).toEqual({ kind: "zero" });
    expect(classifyOrderedQty("nope")).toEqual({ kind: "decimal" });
    expect(classifyOrderedQty("100000000000000")).toEqual({ kind: "decimal" });
    expect(classifyOrderedQty("1.2")).toEqual({ kind: "ok", orderedQty: "1.2000" });
    expect(classifyOrderedQty("99999999999999.9999")).toMatchObject({ kind: "ok" });
  });

  it("accepts only an exact ship day", () => {
    expect(requestedShipAtFromDay("2026-12-08")).toBe("2026-12-08T00:00:00.000Z");
    expect(requestedShipAtFromDay("2026-12-08T00:00:00.000Z")).toBeUndefined();
  });
});

describe("sales order requests", () => {
  it("calls each sales-order action and both warehouse ids on the list", async () => {
    const seen: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        seen.push(String(url));
        return new Response(JSON.stringify({ id: "so", data: [], meta: { totalPages: 1 } }), {
          status: 200,
        });
      }),
    );
    await listSalesOrders({
      search: " so ",
      sort: "number:desc",
      status: "CONFIRMED",
      customerId: "c",
      warehouseId: "wh",
    });
    await listSalesOrders({ sort: "default", status: "OPEN", search: " " });
    await getSalesOrder("so/1");
    await createSalesOrder({ customerId: "c", warehouseId: "wh", lines: [] }, "key");
    await confirmSalesOrder("so/1");
    await allocateSalesOrder("so/1");
    await pickSalesOrder("so/1");
    await shipSalesOrder("so/1");
    await cancelSalesOrder("so 1");
    await getPickList("so/1");
    await fetchCustomer("c/1");
    await fetchWarehouse("w/1");

    expect(seen[0]).toContain("status=CONFIRMED");
    expect(seen[0]).toContain("warehouseId=wh");
    expect(seen[1]).not.toContain("status=");
    expect(seen[1]).not.toContain("sort=");
    expect(seen[4]).toBe("/backend/sales-orders/so%2F1/confirm");
    expect(seen[5]).toBe("/backend/sales-orders/so%2F1/allocate");
    expect(seen[6]).toBe("/backend/sales-orders/so%2F1/pick");
    expect(seen[7]).toBe("/backend/sales-orders/so%2F1/ship");
    expect(seen[8]).toBe("/backend/sales-orders/so%201/cancel");
    expect(seen[9]).toBe("/backend/sales-orders/so%2F1/pick-list");
    expect(seen[10]).toBe("/backend/customers/c%2F1");
    expect(seen[11]).toBe("/backend/warehouses/w%2F1");
  });

  it("returns null when the customer or warehouse cannot be read", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 404 })));
    await expect(fetchCustomer("missing")).resolves.toBeNull();
    await expect(fetchWarehouse("missing")).resolves.toBeNull();
  });

  it("sums available stock and skips a value that is not a decimal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const page = String(url).includes("page=2") ? "2" : "1";
        const data =
          page === "1"
            ? [
                { available: "1.5000" },
                { available: "nope" },
                { available: "-0.2500" },
              ]
            : [{ available: "0.2500" }];
        return new Response(
          JSON.stringify({ data, meta: { page: Number(page), pageSize: 100, total: 4, totalPages: 2 } }),
          { status: 200 },
        );
      }),
    );
    await expect(availableInWarehouse("p", "wh")).resolves.toBe("1.5000");
  });

  it("formats a negative available total", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            data: [{ available: "-1.2500" }],
            meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
          }),
          { status: 200 },
        ),
      ),
    );
    await expect(availableInWarehouse("p", "wh")).resolves.toBe("-1.2500");
  });
});
