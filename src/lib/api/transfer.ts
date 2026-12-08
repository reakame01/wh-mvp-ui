import { apiRequest } from "@/lib/api/client";
import { type PagedResult, type Warehouse } from "@/lib/api/master-data";
import { decimalToScaled, listStockBalances } from "@/lib/api/stock";

export const TRANSFER_PAGE_SIZE = 20;
const DECIMAL_SCALE = BigInt(10000);
const MAX_ABS_SCALED = BigInt(10) ** BigInt(18);
export const NOTE_MAX = 500;

export const TRANSFER_STATUSES = ["DRAFT", "IN_TRANSIT", "RECEIVED", "CANCELLED"] as const;

export type TransferStatus = (typeof TRANSFER_STATUSES)[number];

const TRANSFER_SORTS = new Set([
  "createdAt:asc",
  "createdAt:desc",
  "number:asc",
  "number:desc",
  "status:asc",
  "status:desc",
]);

export type TransferLine = {
  id: string;
  lineNumber: number;
  productId: string;
  productSku: string;
  fromLocationId: string;
  fromLocationCode: string;
  toLocationId: string;
  toLocationCode: string;
  quantity: string;
};

export type TransferHeader = {
  id: string;
  number: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  status: TransferStatus;
  note: string | null;
  createdByUserId: string;
  dispatchedByUserId: string | null;
  dispatchedAt: string | null;
  receivedByUserId: string | null;
  receivedAt: string | null;
  cancelledByUserId: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StockTransfer = TransferHeader & {
  lines: TransferLine[];
};

export type TransferDraftLine = {
  productId: string;
  fromLocationId: string;
  toLocationId: string;
  quantity: string;
};

export type CreateTransferBody = {
  fromWarehouseId: string;
  toWarehouseId: string;
  note?: string;
  lines: TransferDraftLine[];
};

export type TransferListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  status?: string;
  fromWarehouseId?: string;
  toWarehouseId?: string;
  productId?: string;
};

export function listTransfers(query: TransferListQuery): Promise<PagedResult<TransferHeader>> {
  return apiRequest<PagedResult<TransferHeader>>(`/transfers${transferQuery(query)}`);
}

export function getTransfer(id: string): Promise<StockTransfer> {
  return apiRequest<StockTransfer>(`/transfers/${encodeURIComponent(id)}`);
}

export function createTransfer(body: CreateTransferBody, idempotencyKey: string): Promise<StockTransfer> {
  return apiRequest<StockTransfer>("/transfers", {
    method: "POST",
    body,
    idempotencyKey,
  });
}

export function dispatchTransfer(id: string): Promise<StockTransfer> {
  return transition(id, "dispatch");
}

export function receiveTransfer(id: string): Promise<StockTransfer> {
  return transition(id, "receive");
}

export function cancelTransfer(id: string): Promise<StockTransfer> {
  return transition(id, "cancel");
}

export function fetchWarehouse(id: string): Promise<Warehouse | null> {
  return apiRequest<Warehouse>(`/warehouses/${encodeURIComponent(id)}`).catch(() => null);
}

export async function availableAtBin(productId: string, locationId: string): Promise<string> {
  const page = await listStockBalances({
    page: 1,
    pageSize: TRANSFER_PAGE_SIZE,
    productId,
    locationId,
  });
  const row = page.data.find((item) => item.productId === productId && item.locationId === locationId);
  return row?.available ?? "0.0000";
}

export function classifyQuantity(
  value: string,
): { kind: "blank" } | { kind: "decimal" } | { kind: "zero" } | { kind: "ok"; quantity: string } {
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
  return { kind: "ok", quantity: formatScaled(scaled) };
}

function transition(id: string, action: string): Promise<StockTransfer> {
  return apiRequest<StockTransfer>(`/transfers/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
  });
}

function transferQuery(query: TransferListQuery): string {
  return toQuery({
    page: query.page ?? 1,
    pageSize: query.pageSize ?? TRANSFER_PAGE_SIZE,
    search: blankToUndefined(query.search),
    sort: allowedSort(query.sort),
    status: oneOf(query.status, TRANSFER_STATUSES),
    fromWarehouseId: blankToUndefined(query.fromWarehouseId),
    toWarehouseId: blankToUndefined(query.toWarehouseId),
    productId: blankToUndefined(query.productId),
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
  if (!sort || sort === "default" || !TRANSFER_SORTS.has(sort)) {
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
