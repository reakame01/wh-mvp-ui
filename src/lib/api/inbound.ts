import { apiRequest } from "@/lib/api/client";
import type { Contact, PagedResult } from "@/lib/api/master-data";
import { decimalToScaled } from "@/lib/api/stock";

export const INBOUND_PAGE_SIZE = 20;
const DECIMAL_SCALE = BigInt(10000);

export const PURCHASE_ORDER_STATUSES = [
  "DRAFT",
  "ORDERED",
  "PARTIALLY_RECEIVED",
  "RECEIVED",
  "CANCELLED",
] as const;

export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

const PURCHASE_ORDER_SORTS = new Set([
  "createdAt:asc",
  "createdAt:desc",
  "number:asc",
  "number:desc",
  "status:asc",
  "status:desc",
  "expectedAt:asc",
  "expectedAt:desc",
]);

const GOODS_RECEIPT_SORTS = new Set([
  "createdAt:asc",
  "createdAt:desc",
  "number:asc",
  "number:desc",
]);

export type PurchaseOrderLine = {
  id: string;
  lineNumber: number;
  productId: string;
  orderedQty: string;
  receivedQty: string;
};

export type PurchaseOrder = {
  id: string;
  number: string;
  supplierId: string;
  status: PurchaseOrderStatus;
  expectedAt: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  lines: PurchaseOrderLine[];
};

export type PurchaseOrderHeader = Omit<PurchaseOrder, "lines">;

export type GoodsReceiptLine = {
  id: string;
  lineNumber: number;
  purchaseOrderLineId: string;
  productId: string;
  locationId: string;
  quantityReceived: string;
};

export type GoodsReceipt = {
  id: string;
  number: string;
  purchaseOrderId: string;
  purchaseOrderStatus: PurchaseOrderStatus;
  createdByUserId: string;
  createdAt: string;
  lines: GoodsReceiptLine[];
};

export type GoodsReceiptHeader = Omit<GoodsReceipt, "lines">;

export type PurchaseOrderListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  status?: string;
  supplierId?: string;
};

export type GoodsReceiptListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  purchaseOrderId?: string;
};

export type PurchaseOrderDraftLine = {
  productId: string;
  orderedQty: string;
};

export type GoodsReceiptDraftLine = {
  purchaseOrderLineId: string;
  locationId: string;
  quantityReceived: string;
};

export function remainingQuantity(orderedQty: string, receivedQty: string): string | null {
  const ordered = decimalToScaled(orderedQty);
  const received = decimalToScaled(receivedQty);
  if (ordered === null || received === null) {
    return null;
  }
  const remaining = ordered - received;
  if (remaining <= BigInt(0)) {
    return formatScaled(BigInt(0));
  }
  return formatScaled(remaining);
}

export function positiveDecimal(value: string): string | null {
  const scaled = decimalToScaled(value);
  if (scaled === null || scaled <= BigInt(0)) {
    return null;
  }
  return formatScaled(scaled);
}

export function expectedAtFromDay(day: string): string | undefined {
  const match = /^(\d{4}-\d{2}-\d{2})$/.exec(day.trim());
  if (!match) {
    return undefined;
  }
  return `${match[1]}T00:00:00.000Z`;
}

export function listPurchaseOrders(
  query: PurchaseOrderListQuery,
): Promise<PagedResult<PurchaseOrderHeader>> {
  return apiRequest<PagedResult<PurchaseOrderHeader>>(
    `/purchase-orders${purchaseOrderQuery(query)}`,
  );
}

export function getPurchaseOrder(id: string): Promise<PurchaseOrder> {
  return apiRequest<PurchaseOrder>(`/purchase-orders/${encodeURIComponent(id)}`);
}

export function createPurchaseOrder(
  body: {
    supplierId: string;
    expectedAt?: string;
    lines: PurchaseOrderDraftLine[];
  },
  idempotencyKey: string,
): Promise<PurchaseOrder> {
  return apiRequest<PurchaseOrder>("/purchase-orders", {
    method: "POST",
    body,
    idempotencyKey,
  });
}

export function submitPurchaseOrder(id: string): Promise<PurchaseOrder> {
  return apiRequest<PurchaseOrder>(`/purchase-orders/${encodeURIComponent(id)}/submit`, {
    method: "POST",
  });
}

export function cancelPurchaseOrder(id: string): Promise<PurchaseOrder> {
  return apiRequest<PurchaseOrder>(`/purchase-orders/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
  });
}

export function listGoodsReceipts(
  query: GoodsReceiptListQuery,
): Promise<PagedResult<GoodsReceiptHeader>> {
  return apiRequest<PagedResult<GoodsReceiptHeader>>(
    `/goods-receipts${goodsReceiptQuery(query)}`,
  );
}

export function getGoodsReceipt(id: string): Promise<GoodsReceipt> {
  return apiRequest<GoodsReceipt>(`/goods-receipts/${encodeURIComponent(id)}`);
}

export function createGoodsReceipt(
  body: { purchaseOrderId: string; lines: GoodsReceiptDraftLine[] },
  idempotencyKey: string,
): Promise<GoodsReceipt> {
  return apiRequest<GoodsReceipt>("/goods-receipts", {
    method: "POST",
    body,
    idempotencyKey,
  });
}

export function fetchSupplier(id: string): Promise<Contact | null> {
  return apiRequest<Contact>(`/suppliers/${encodeURIComponent(id)}`).catch(() => null);
}

function purchaseOrderQuery(query: PurchaseOrderListQuery): string {
  return toQuery({
    page: query.page ?? 1,
    pageSize: query.pageSize ?? INBOUND_PAGE_SIZE,
    search: blankToUndefined(query.search),
    sort: allowedSort(query.sort, PURCHASE_ORDER_SORTS),
    status: oneOf(query.status, PURCHASE_ORDER_STATUSES),
    supplierId: blankToUndefined(query.supplierId),
  });
}

function goodsReceiptQuery(query: GoodsReceiptListQuery): string {
  return toQuery({
    page: query.page ?? 1,
    pageSize: query.pageSize ?? INBOUND_PAGE_SIZE,
    search: blankToUndefined(query.search),
    sort: allowedSort(query.sort, GOODS_RECEIPT_SORTS),
    purchaseOrderId: blankToUndefined(query.purchaseOrderId),
  });
}

function formatScaled(value: bigint): string {
  const whole = value / DECIMAL_SCALE;
  const fraction = (value % DECIMAL_SCALE).toString().padStart(4, "0");
  return `${whole.toString()}.${fraction}`;
}

function allowedSort(sort: string | undefined, allowed: Set<string>): string | undefined {
  if (!sort || sort === "default" || !allowed.has(sort)) {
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
