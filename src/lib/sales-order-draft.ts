import { classifyOrderedQty } from "@/lib/api/outbound";

export const SALES_ORDER_DRAFT_REQUIRED =
  "Choose a customer, a warehouse, and at least one product with a quantity greater than zero.";

const UNIQUE_PRODUCT = "productId must be unique on a sales order";
const QTY_ZERO = "orderedQty must be greater than zero";
const QTY_DECIMAL = "orderedQty must be a decimal string";
const PRODUCT_INACTIVE = "Cannot order an inactive product";

export type SalesOrderDraftInput = {
  productId: string;
  productActive: boolean | null;
  quantity: string;
};

export type CollectedSalesOrderLines =
  | { ok: true; lines: { productId: string; orderedQty: string }[] }
  | { ok: false; message: string };

export function collectSalesOrderLines(lines: SalesOrderDraftInput[]): CollectedSalesOrderLines {
  const draft: { productId: string; orderedQty: string }[] = [];
  for (const line of lines) {
    const quantity = classifyOrderedQty(line.quantity);
    if (!line.productId && quantity.kind === "blank") {
      continue;
    }
    if (!line.productId) {
      return { ok: false, message: SALES_ORDER_DRAFT_REQUIRED };
    }
    if (quantity.kind === "blank") {
      continue;
    }
    if (quantity.kind === "decimal") {
      return { ok: false, message: QTY_DECIMAL };
    }
    if (quantity.kind === "zero") {
      return { ok: false, message: QTY_ZERO };
    }
    if (line.productActive === false) {
      return { ok: false, message: PRODUCT_INACTIVE };
    }
    draft.push({ productId: line.productId, orderedQty: quantity.orderedQty });
  }
  if (draft.length === 0) {
    return { ok: false, message: SALES_ORDER_DRAFT_REQUIRED };
  }
  if (new Set(draft.map((line) => line.productId)).size !== draft.length) {
    return { ok: false, message: UNIQUE_PRODUCT };
  }
  return { ok: true, lines: draft };
}
