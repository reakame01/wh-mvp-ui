import { apiRequest } from "@/lib/api/client";
import {
  listEveryPage,
  type Contact,
  type PagedResult,
  type Warehouse,
} from "@/lib/api/master-data";
import { decimalToScaled, listStockBalances } from "@/lib/api/stock";

export const OUTBOUND_PAGE_SIZE = 20;
const DECIMAL_SCALE = BigInt(10000);
const MAX_ABS_SCALED = BigInt(10) ** BigInt(18);
const BALANCE_PAGE_SIZE = 100;

export const SALES_ORDER_STATUSES = [
  "DRAFT",
  "CONFIRMED",
  "ALLOCATED",
  "PICKED",
  "SHIPPED",
  "CANCELLED",
] as const;

export type SalesOrderStatus = (typeof SALES_ORDER_STATUSES)[number];

const SALES_ORDER_SORTS = new Set([
  "createdAt:asc",
  "createdAt:desc",
  "number:asc",
  "number:desc",
  "status:asc",
  "status:desc",
  "requestedShipAt:asc",
  "requestedShipAt:desc",
]);

export type SalesOrderLine = {
  id: string;
  lineNumber: number;
  productId: string;
  orderedQty: string;
};

export type SalesOrder = {
  id: string;
  number: string;
  customerId: string;
  warehouseId: string;
  status: SalesOrderStatus;
  requestedShipAt: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  lines: SalesOrderLine[];
};

export type SalesOrderHeader = Omit<SalesOrder, "lines">;

export type SalesOrderDraftLine = {
  productId: string;
  orderedQty: string;
};

export type CreateSalesOrderBody = {
  customerId: string;
  warehouseId: string;
  requestedShipAt?: string;
  lines: SalesOrderDraftLine[];
};

export type PickListItem = {
  allocationId: string;
  lineNumber: number;
  productId: string;
  sku: string;
  locationId: string;
  locationCode: string;
  quantity: string;
};

export type PickList = {
  salesOrderId: string;
  status: SalesOrderStatus;
  items: PickListItem[];
};

export type SalesOrderListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  status?: string;
  customerId?: string;
  warehouseId?: string;
};

export function listSalesOrders(
  query: SalesOrderListQuery,
): Promise<PagedResult<SalesOrderHeader>> {
  return apiRequest<PagedResult<SalesOrderHeader>>(`/sales-orders${salesOrderQuery(query)}`);
}

export function getSalesOrder(id: string): Promise<SalesOrder> {
  return apiRequest<SalesOrder>(`/sales-orders/${encodeURIComponent(id)}`);
}

export function createSalesOrder(
  body: CreateSalesOrderBody,
  idempotencyKey: string,
): Promise<SalesOrder> {
  return apiRequest<SalesOrder>("/sales-orders", {
    method: "POST",
    body,
    idempotencyKey,
  });
}

export function confirmSalesOrder(id: string): Promise<SalesOrder> {
  return transition(id, "confirm");
}

export function allocateSalesOrder(id: string): Promise<SalesOrder> {
  return transition(id, "allocate");
}

export function pickSalesOrder(id: string): Promise<SalesOrder> {
  return transition(id, "pick");
}

export function shipSalesOrder(id: string): Promise<SalesOrder> {
  return transition(id, "ship");
}

export function cancelSalesOrder(id: string): Promise<SalesOrder> {
  return transition(id, "cancel");
}

export function getPickList(id: string): Promise<PickList> {
  return apiRequest<PickList>(`/sales-orders/${encodeURIComponent(id)}/pick-list`);
}

export function fetchCustomer(id: string): Promise<Contact | null> {
  return apiRequest<Contact>(`/customers/${encodeURIComponent(id)}`).catch(() => null);
}

export function fetchWarehouse(id: string): Promise<Warehouse | null> {
  return apiRequest<Warehouse>(`/warehouses/${encodeURIComponent(id)}`).catch(() => null);
}

export async function availableInWarehouse(productId: string, warehouseId: string): Promise<string> {
  const rows = await listEveryPage((page) =>
    listStockBalances({
      page,
      pageSize: BALANCE_PAGE_SIZE,
      productId,
      warehouseId,
    }),
  );
  let total = BigInt(0);
  for (const row of rows) {
    const scaled = decimalToScaled(row.available);
    if (scaled !== null) {
      total += scaled;
    }
  }
  return formatScaled(total);
}

export function requestedShipAtFromDay(day: string): string | undefined {
  const match = /^(\d{4}-\d{2}-\d{2})$/.exec(day.trim());
  if (!match) {
    return undefined;
  }
  return `${match[1]}T00:00:00.000Z`;
}

function transition(id: string, action: string): Promise<SalesOrder> {
  return apiRequest<SalesOrder>(`/sales-orders/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
  });
}

function salesOrderQuery(query: SalesOrderListQuery): string {
  return toQuery({
    page: query.page ?? 1,
    pageSize: query.pageSize ?? OUTBOUND_PAGE_SIZE,
    search: blankToUndefined(query.search),
    sort: allowedSort(query.sort),
    status: oneOf(query.status, SALES_ORDER_STATUSES),
    customerId: blankToUndefined(query.customerId),
    warehouseId: blankToUndefined(query.warehouseId),
  });
}

function formatScaled(value: bigint): string {
  const negative = value < BigInt(0);
  const abs = negative ? -value : value;
  const whole = abs / DECIMAL_SCALE;
  const fraction = (abs % DECIMAL_SCALE).toString().padStart(4, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${fraction}`;
}

function allowedSort(sort: string | undefined): string | undefined {
  if (!sort || sort === "default" || !SALES_ORDER_SORTS.has(sort)) {
    return undefined;
  }
  return sort;
}

function oneOf(value: string | undefined, allowed: readonly string[]): string | undefined {
  if (!value || !allowed.includes(value)) {
    return undefined;
  }
  return value;
}

function blankToUndefined(value: string | undefined): string | undefined {
  const text = value?.trim();
  return text ? text : undefined;
}

function toQuery(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function classifyOrderedQty(
  value: string,
): { kind: "blank" } | { kind: "decimal" } | { kind: "zero" } | { kind: "ok"; orderedQty: string } {
  const text = value.trim();
  if (!text) {
    return { kind: "blank" };
  }
  const scaled = decimalToScaled(text);
  if (scaled === null || scaled >= MAX_ABS_SCALED || scaled <= -MAX_ABS_SCALED) {
    return { kind: "decimal" };
  }
  if (scaled <= BigInt(0)) {
    return { kind: "zero" };
  }
  return { kind: "ok", orderedQty: formatScaled(scaled) };
}
