import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import {
  createCategory,
  createCustomer,
  createLocation,
  createProduct,
  createSupplier,
  createWarehouse,
  errorText,
  formatTimestamp,
  getWarehouse,
  listCategories,
  listCustomers,
  listEveryPage,
  listProducts,
  listSuppliers,
  listWarehouseLocations,
  listWarehouses,
  toListParams,
  updateCategory,
  updateCustomer,
  updateLocation,
  updateProduct,
  updateSupplier,
  updateWarehouse,
} from "@/lib/api/master-data";

const page = { data: [{ id: "row-1" }], meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 } };

function calls() {
  const seen: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      seen.push({ url: String(url), init });
      return new Response(JSON.stringify(page), { status: 200 });
    }),
  );
  return seen;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("master data requests", () => {
  it("calls each catalog endpoint and skips empty query values", async () => {
    const seen = calls();
    await listCategories({ search: undefined, isActive: false });
    await createCategory({ code: "C", name: "Cat" });
    await updateCategory("c/1", { name: "Next" });
    await listSuppliers({});
    await createSupplier({ code: "S", name: "Sup" });
    await updateSupplier("s 1", { isActive: false });
    await listCustomers({});
    await createCustomer({ code: "U", name: "Cus" });
    await updateCustomer("u", { name: "Next" });
    await listWarehouses({});
    await createWarehouse({ code: "W", name: "Wh" });
    await getWarehouse("w/1");
    await updateWarehouse("w", { name: "Next" });
    await listWarehouseLocations("w 1", {});
    await createLocation({ warehouseId: "w", code: "B", name: "Bin" });
    await updateLocation("bin", { isActive: true });
    await listProducts({});
    await createProduct({
      sku: "SKU",
      name: "Bolt",
      categoryId: "c",
      unit: "ea",
      reorderPoint: "1.0000",
    });
    await updateProduct("p", { name: "Bolt" });

    const urls = seen.map((call) => call.url);
    expect(urls[0]).toBe("/backend/categories?isActive=false");
    expect(urls).toEqual([
      "/backend/categories?isActive=false",
      "/backend/categories",
      "/backend/categories/c%2F1",
      "/backend/suppliers",
      "/backend/suppliers",
      "/backend/suppliers/s%201",
      "/backend/customers",
      "/backend/customers",
      "/backend/customers/u",
      "/backend/warehouses",
      "/backend/warehouses",
      "/backend/warehouses/w%2F1",
      "/backend/warehouses/w",
      "/backend/warehouses/w%201/locations",
      "/backend/locations",
      "/backend/locations/bin",
      "/backend/products",
      "/backend/products",
      "/backend/products/p",
    ]);
    expect(seen[1].init?.method).toBe("POST");
    expect(seen[2].init?.method).toBe("PATCH");
  });
});

describe("list helpers", () => {
  it("maps active, inactive, and sort choices", () => {
    expect(toListParams({ search: "  bolt ", status: "ACTIVE", sort: "name", page: 2 })).toEqual({
      page: 2,
      pageSize: 20,
      search: "bolt",
      isActive: true,
      sort: "name:asc",
    });
    expect(
      toListParams(
        { search: " ", status: "INACTIVE", sort: "code", page: 1 },
        { categoryId: "cat", pageSize: 50 },
      ),
    ).toMatchObject({ isActive: false, sort: "code:asc", categoryId: "cat", pageSize: 50 });
    expect(toListParams({ search: "", status: "ALL", sort: "sku", page: 1 }).sort).toBe("sku:asc");
    expect(toListParams({ search: "", status: "ALL", sort: "default", page: 1 }).sort).toBeUndefined();
  });

  it("formats errors and timestamps", () => {
    expect(errorText(new Error("x"))).toBe("Request failed");
    expect(errorText(new ApiError({ status: 400, message: "Bad" }))).toBe("Bad");
    expect(
      errorText(
        new ApiError({
          status: 409,
          message: "Short",
          details: { onHand: "1.0000", reserved: "2.0000", inTransit: "3.0000" },
        }),
      ),
    ).toBe("Short On hand 1.0000, reserved 2.0000, in transit 3.0000.");
    expect(
      errorText(new ApiError({ status: 409, message: "Open", details: { count: 2, purchaseOrderIds: [] } })),
    ).toBe("Open Open purchase orders: 2.");
    expect(formatTimestamp("not-a-date")).toBe("not-a-date");
    expect(formatTimestamp("2026-12-08T10:15:00.000Z")).toBe("2026-12-08 10:15");
  });

  it("loads every page and stops on a single page", async () => {
    const load = vi.fn(async (pageNumber: number) => ({
      data: [pageNumber],
      meta: { page: pageNumber, pageSize: 1, total: 2, totalPages: pageNumber === 1 ? 2 : 2 },
    }));
    await expect(listEveryPage(load)).resolves.toEqual([1, 2]);
    const once = vi.fn(async () => ({
      data: ["only"],
      meta: { page: 1, pageSize: 1, total: 1, totalPages: 1 },
    }));
    await expect(listEveryPage(once)).resolves.toEqual(["only"]);
    expect(once).toHaveBeenCalledTimes(1);
  });
});
