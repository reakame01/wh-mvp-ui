import { classifyQuantity, type TransferDraftLine } from "@/lib/api/transfer";

const LINES_EMPTY = "lines must not be empty";
const QTY_DECIMAL = "quantity must be a decimal string";
const QTY_ZERO = "quantity must be greater than zero";
const SAME_BIN = "fromLocationId and toLocationId must be different";
const UNIQUE_LINE = "productId and fromLocationId must be unique on a transfer";
const PRODUCT_BLANK = "productId must not be blank";
const FROM_BLANK = "fromLocationId must not be blank";
const TO_BLANK = "toLocationId must not be blank";
const PRODUCT_INACTIVE = "Cannot transfer an inactive product";
const LOCATION_INACTIVE = "Cannot transfer from or to an inactive bin";

export type TransferDraftInput = {
  productId: string;
  fromLocationId: string;
  toLocationId: string;
  quantity: string;
  productActive: boolean | null;
  fromLocationActive: boolean | null;
  toLocationActive: boolean | null;
};

export type CollectedTransferLines =
  | { ok: true; lines: TransferDraftLine[] }
  | { ok: false; message: string };

export function collectTransferLines(lines: TransferDraftInput[]): CollectedTransferLines {
  const draft: TransferDraftLine[] = [];
  for (const line of lines) {
    if (isBlankLine(line)) {
      continue;
    }
    if (!line.productId) {
      return { ok: false, message: PRODUCT_BLANK };
    }
    if (!line.fromLocationId) {
      return { ok: false, message: FROM_BLANK };
    }
    if (!line.toLocationId) {
      return { ok: false, message: TO_BLANK };
    }
    const quantity = classifyQuantity(line.quantity);
    if (quantity.kind === "blank" || quantity.kind === "decimal") {
      return { ok: false, message: QTY_DECIMAL };
    }
    if (quantity.kind === "zero") {
      return { ok: false, message: QTY_ZERO };
    }
    if (line.fromLocationId === line.toLocationId) {
      return { ok: false, message: SAME_BIN };
    }
    if (line.productActive === false) {
      return { ok: false, message: PRODUCT_INACTIVE };
    }
    if (line.fromLocationActive === false || line.toLocationActive === false) {
      return { ok: false, message: LOCATION_INACTIVE };
    }
    draft.push({
      productId: line.productId,
      fromLocationId: line.fromLocationId,
      toLocationId: line.toLocationId,
      quantity: quantity.quantity,
    });
  }
  if (draft.length === 0) {
    return { ok: false, message: LINES_EMPTY };
  }
  const keys = draft.map((line) => `${line.productId}\0${line.fromLocationId}`);
  if (new Set(keys).size !== keys.length) {
    return { ok: false, message: UNIQUE_LINE };
  }
  return { ok: true, lines: draft };
}

function isBlankLine(line: TransferDraftInput): boolean {
  return !line.productId && !line.fromLocationId && !line.toLocationId && !line.quantity.trim();
}
