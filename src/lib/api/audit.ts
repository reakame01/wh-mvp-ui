import { ApiError, apiRequest } from "@/lib/api/client";
import { type PagedResult } from "@/lib/api/master-data";

export const AUDIT_PAGE_SIZE = 20;
const ID_MAX = 64;
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const REQUEST_ID_MESSAGE =
  "requestId must match /^[A-Za-z0-9._-]{1,128}$/ regular expression";
export const ENTITY_ID_MESSAGE = "entityId must be shorter than or equal to 64 characters";
export const ACTOR_ID_MESSAGE = "actorUserId must be shorter than or equal to 64 characters";
export const RANGE_MESSAGE = "from must be earlier than to";

export const AUDIT_ACTIONS_BY_ENTITY_TYPE = {
  USER: ["USER_CREATED"],
  AUTH: ["AUTH_LOGIN_SUCCEEDED", "AUTH_LOGIN_FAILED", "AUTH_LOGOUT"],
  CATEGORY: ["CATEGORY_CREATED", "CATEGORY_UPDATED"],
  SUPPLIER: ["SUPPLIER_CREATED", "SUPPLIER_UPDATED"],
  CUSTOMER: ["CUSTOMER_CREATED", "CUSTOMER_UPDATED"],
  WAREHOUSE: ["WAREHOUSE_CREATED", "WAREHOUSE_UPDATED"],
  LOCATION: ["LOCATION_CREATED", "LOCATION_UPDATED"],
  PRODUCT: ["PRODUCT_CREATED", "PRODUCT_UPDATED"],
  STOCK_MOVEMENT: ["STOCK_ADJUSTED", "STOCK_ADJUSTMENT_REVERSED"],
  PURCHASE_ORDER: [
    "PURCHASE_ORDER_CREATED",
    "PURCHASE_ORDER_SUBMITTED",
    "PURCHASE_ORDER_CANCELLED",
  ],
  GOODS_RECEIPT: ["GOODS_RECEIPT_RECORDED"],
  SALES_ORDER: [
    "SALES_ORDER_CREATED",
    "SALES_ORDER_CONFIRMED",
    "SALES_ORDER_ALLOCATED",
    "SALES_ORDER_PICKED",
    "SALES_ORDER_SHIPPED",
    "SALES_ORDER_CANCELLED",
  ],
  STOCK_TRANSFER: [
    "STOCK_TRANSFER_CREATED",
    "STOCK_TRANSFER_DISPATCHED",
    "STOCK_TRANSFER_RECEIVED",
    "STOCK_TRANSFER_CANCELLED",
  ],
} as const;

export type AuditEntityType = keyof typeof AUDIT_ACTIONS_BY_ENTITY_TYPE;

export const AUDIT_ENTITY_TYPES = Object.keys(AUDIT_ACTIONS_BY_ENTITY_TYPE) as AuditEntityType[];

export const AUDIT_ACTIONS = AUDIT_ENTITY_TYPES.flatMap(
  (entityType) => AUDIT_ACTIONS_BY_ENTITY_TYPE[entityType],
);

const AUDIT_SORTS = new Set(["occurredAt:asc", "occurredAt:desc"]);

export type AuditActor = {
  userId: string;
  email: string;
  role: string;
};

export type AuditLog = {
  id: string;
  occurredAt: string;
  actor: AuditActor | null;
  action: string;
  entityType: string;
  entityId: string | null;
  requestId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
};

export type AuditListQuery = {
  page?: number;
  pageSize?: number;
  sort?: string;
  entityType?: string;
  action?: string;
  actorUserId?: string;
  entityId?: string;
  requestId?: string;
  from?: string;
  to?: string;
};

export function actionsFor(entityType: string): readonly string[] {
  if (!isEntityType(entityType)) {
    return AUDIT_ACTIONS;
  }
  return AUDIT_ACTIONS_BY_ENTITY_TYPE[entityType];
}

export function actorLabel(actor: AuditActor | null): string {
  if (!actor) {
    return "Unknown actor";
  }
  return `${actor.email} · ${actor.role}`;
}

export function auditListIssue(query: AuditListQuery): string | null {
  const requestId = blankToUndefined(query.requestId);
  if (requestId && !REQUEST_ID_PATTERN.test(requestId)) {
    return REQUEST_ID_MESSAGE;
  }
  if (tooLong(query.entityId)) {
    return ENTITY_ID_MESSAGE;
  }
  if (tooLong(query.actorUserId)) {
    return ACTOR_ID_MESSAGE;
  }
  const from = dayBound(query.from, false);
  const to = dayBound(query.to, true);
  if (from && to && from >= to) {
    return RANGE_MESSAGE;
  }
  return null;
}

export function listAuditLogs(query: AuditListQuery): Promise<PagedResult<AuditLog>> {
  const issue = auditListIssue(query);
  if (issue) {
    return Promise.reject(
      new ApiError({
        status: 400,
        code: issue === RANGE_MESSAGE ? "AUDIT_INVALID_FILTER" : undefined,
        message: issue,
      }),
    );
  }
  return apiRequest<PagedResult<AuditLog>>(`/audit-logs${auditQuery(query)}`);
}

export function getAuditLog(id: string): Promise<AuditLog> {
  return apiRequest<AuditLog>(`/audit-logs/${encodeURIComponent(id)}`);
}

function auditQuery(query: AuditListQuery): string {
  const entityType = oneOf(query.entityType, AUDIT_ENTITY_TYPES);
  return toQuery({
    page: query.page ?? 1,
    pageSize: AUDIT_PAGE_SIZE,
    sort: allowedSort(query.sort),
    entityType,
    action: oneOf(query.action, entityType ? actionsFor(entityType) : AUDIT_ACTIONS),
    actorUserId: boundedId(query.actorUserId),
    entityId: boundedId(query.entityId),
    requestId: validRequestId(query.requestId),
    from: dayBound(query.from, false),
    to: dayBound(query.to, true),
  });
}

function isEntityType(value: string): value is AuditEntityType {
  return AUDIT_ENTITY_TYPES.some((entityType) => entityType === value);
}

function tooLong(value: string | undefined): boolean {
  const text = value?.trim() ?? "";
  return text.length > ID_MAX;
}

function boundedId(value: string | undefined): string | undefined {
  const text = blankToUndefined(value);
  if (!text || text.length > ID_MAX) {
    return undefined;
  }
  return text;
}

function validRequestId(value: string | undefined): string | undefined {
  const text = blankToUndefined(value);
  if (!text || !REQUEST_ID_PATTERN.test(text)) {
    return undefined;
  }
  return text;
}

function dayBound(value: string | undefined, end: boolean): string | undefined {
  const day = DAY_PATTERN.exec(value?.trim() ?? "");
  if (!day) {
    return undefined;
  }
  if (!end) {
    return `${day[1]}-${day[2]}-${day[3]}T00:00:00.000Z`;
  }
  const next = new Date(Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]) + 1));
  return `${next.toISOString().slice(0, 10)}T00:00:00.000Z`;
}

function allowedSort(sort: string | undefined): string | undefined {
  if (!sort || sort === "default" || !AUDIT_SORTS.has(sort)) {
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
