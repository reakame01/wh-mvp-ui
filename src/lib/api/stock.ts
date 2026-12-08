import { apiRequest } from "@/lib/api/client";
import {
  listProducts,
  PICKER_PAGE_SIZE,
  type ListParams,
  type Location,
  type PagedResult,
  type Product,
} from "@/lib/api/master-data";

export const STOCK_PAGE_SIZE = 20;
const DECIMAL_PLACES = 4;
const DECIMAL_SCALE = BigInt(10000);

export const MOVEMENT_TYPES = [
  "ADJUSTMENT",
  "RECEIPT",
  "ISSUE",
  "TRANSFER_OUT",
  "TRANSFER_IN",
] as const;

export const REASON_CODES = ["DAMAGED", "LOST", "MISCOUNT", "FOUND", "OTHER"] as const;

const BALANCE_SORTS = new Set([
  "updatedAt:asc",
  "updatedAt:desc",
  "onHand:asc",
  "onHand:desc",
]);

const MOVEMENT_SORTS = new Set([
  "createdAt:asc",
  "createdAt:desc",
  "quantityDelta:asc",
  "quantityDelta:desc",
]);

export type MovementType = (typeof MOVEMENT_TYPES)[number];
export type ReasonCode = (typeof REASON_CODES)[number];

export type StockBalance = {
  productId: string;
  locationId: string;
  onHand: string;
  reserved: string;
  available: string;
  updatedAt: string;
};

export type StockMovement = {
  id: string;
  productId: string;
  locationId: string;
  type: MovementType;
  quantityDelta: string;
  reasonCode: ReasonCode | null;
  note: string | null;
  goodsReceiptLineId: string | null;
  stockAllocationId: string | null;
  stockTransferLineId: string | null;
  countedQuantity: string | null;
  reversesMovementId: string | null;
  reversedByMovementId: string | null;
  createdByUserId: string;
  idempotencyKey: string;
  createdAt: string;
};

export type BalanceListQuery = {
  page?: number;
  pageSize?: number;
  sort?: string;
  productId?: string;
  locationId?: string;
  warehouseId?: string;
  lowStock?: boolean;
};

export type MovementListQuery = {
  page?: number;
  pageSize?: number;
  sort?: string;
  productId?: string;
  locationId?: string;
  warehouseId?: string;
  type?: string;
  reasonCode?: string;
  createdFrom?: string;
  createdTo?: string;
};

export function decimalToScaled(value: string): bigint | null {
  const match = /^(-?)(\d+)(?:\.(\d{1,4}))?$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const sign = match[1] === "-" ? BigInt(-1) : BigInt(1);
  const fraction = (match[3] ?? "").padEnd(DECIMAL_PLACES, "0");
  return sign * (BigInt(match[2]) * DECIMAL_SCALE + BigInt(fraction));
}

export function isLowStock(onHand: string, reorderPoint: string): boolean {
  const onHandScaled = decimalToScaled(onHand);
  const reorderScaled = decimalToScaled(reorderPoint);
  if (onHandScaled === null || reorderScaled === null) {
    return false;
  }
  return onHandScaled <= reorderScaled;
}

export function formatSignedDelta(value: string): string {
  const scaled = decimalToScaled(value);
  if (scaled === null || scaled <= BigInt(0)) {
    return value;
  }
  return `+${value}`;
}

export function utcDayStart(day: string): string | undefined {
  return dayBound(day, false);
}

export function utcDayEnd(day: string): string | undefined {
  return dayBound(day, true);
}

export function listStockBalances(query: BalanceListQuery): Promise<PagedResult<StockBalance>> {
  return apiRequest<PagedResult<StockBalance>>(`/stock/balances${balanceQuery(query)}`);
}

export function getStockBalance(productId: string, locationId: string): Promise<StockBalance> {
  return apiRequest<StockBalance>(
    `/stock/balances/${encodeURIComponent(productId)}/${encodeURIComponent(locationId)}`,
  );
}

export function listStockMovements(query: MovementListQuery): Promise<PagedResult<StockMovement>> {
  return apiRequest<PagedResult<StockMovement>>(`/stock/movements${movementQuery(query)}`);
}

export function getStockMovement(id: string): Promise<StockMovement> {
  return apiRequest<StockMovement>(`/stock/movements/${encodeURIComponent(id)}`);
}

export type PostAdjustmentInput = {
  productId: string;
  locationId: string;
  reasonCode: ReasonCode;
  note?: string;
} & (
  | { quantityDelta: string; countedQuantity?: undefined }
  | { countedQuantity: string; quantityDelta?: undefined }
);

export function postAdjustment(
  input: PostAdjustmentInput,
  idempotencyKey: string,
): Promise<StockMovement> {
  const body: {
    productId: string;
    locationId: string;
    reasonCode: ReasonCode;
    note?: string;
    quantityDelta?: string;
    countedQuantity?: string;
  } = {
    productId: input.productId,
    locationId: input.locationId,
    reasonCode: input.reasonCode,
  };
  if (input.quantityDelta !== undefined) {
    body.quantityDelta = input.quantityDelta;
  } else {
    body.countedQuantity = input.countedQuantity;
  }
  if (input.note !== undefined) {
    body.note = input.note;
  }
  return apiRequest<StockMovement>("/stock/adjustments", {
    method: "POST",
    body,
    idempotencyKey,
  });
}

export function reverseAdjustment(movementId: string, note: string): Promise<StockMovement> {
  return apiRequest<StockMovement>(
    `/stock/adjustments/${encodeURIComponent(movementId)}/reversal`,
    { method: "POST", body: { note } },
  );
}

export function fetchProduct(id: string): Promise<Product | null> {
  return readOrNull<Product>(`/products/${encodeURIComponent(id)}`);
}

export function fetchLocation(id: string): Promise<Location | null> {
  return readOrNull<Location>(`/locations/${encodeURIComponent(id)}`);
}

export function searchProducts(search: string): Promise<Product[]> {
  return searchPage(listProducts, search);
}

export function searchLocations(search: string, warehouseId?: string): Promise<Location[]> {
  const params: ListParams & { warehouseId?: string } = {
    page: 1,
    pageSize: PICKER_PAGE_SIZE,
    sort: "code:asc",
  };
  const text = search.trim();
  if (text) {
    params.search = text;
  }
  if (warehouseId) {
    params.warehouseId = warehouseId;
  }
  return apiRequest<PagedResult<Location>>(`/locations${toQuery(params)}`).then((page) => page.data);
}

export function linkedDocumentId(movement: StockMovement): string | null {
  return movement.goodsReceiptLineId ?? movement.stockAllocationId ?? movement.stockTransferLineId;
}

function searchPage<T>(
  load: (params: ListParams) => Promise<PagedResult<T>>,
  search: string,
): Promise<T[]> {
  const params: ListParams = { page: 1, pageSize: PICKER_PAGE_SIZE, sort: "sku:asc" };
  const text = search.trim();
  if (text) {
    params.search = text;
  }
  return load(params).then((page) => page.data);
}

async function readOrNull<T>(path: string): Promise<T | null> {
  try {
    return await apiRequest<T>(path);
  } catch {
    return null;
  }
}

function balanceQuery(query: BalanceListQuery): string {
  return toQuery({
    page: query.page ?? 1,
    pageSize: query.pageSize ?? STOCK_PAGE_SIZE,
    sort: allowedSort(query.sort, BALANCE_SORTS),
    productId: blankToUndefined(query.productId),
    locationId: blankToUndefined(query.locationId),
    warehouseId: blankToUndefined(query.warehouseId),
    lowStock: query.lowStock ? "true" : undefined,
  });
}

function movementQuery(query: MovementListQuery): string {
  return toQuery({
    page: query.page ?? 1,
    pageSize: query.pageSize ?? STOCK_PAGE_SIZE,
    sort: allowedSort(query.sort, MOVEMENT_SORTS),
    productId: blankToUndefined(query.productId),
    locationId: blankToUndefined(query.locationId),
    warehouseId: blankToUndefined(query.warehouseId),
    type: oneOf(query.type, MOVEMENT_TYPES),
    reasonCode: oneOf(query.reasonCode, REASON_CODES),
    createdFrom: dayBound(query.createdFrom, false),
    createdTo: dayBound(query.createdTo, true),
  });
}

function dayBound(value: string | undefined, end: boolean): string | undefined {
  if (!value) {
    return undefined;
  }
  const day = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  if (!day) {
    return undefined;
  }
  return end ? `${day[1]}T23:59:59.999Z` : `${day[1]}T00:00:00.000Z`;
}

function allowedSort(sort: string | undefined, allowed: Set<string>): string | undefined {
  if (!sort || !allowed.has(sort)) {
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
