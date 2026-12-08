import { describe, expect, it } from "vitest";
import { collectTransferLines, type TransferDraftInput } from "@/lib/transfer-draft";

function line(patch: Partial<TransferDraftInput> = {}): TransferDraftInput {
  return {
    productId: "p",
    fromLocationId: "a",
    toLocationId: "b",
    quantity: "1",
    productActive: true,
    fromLocationActive: true,
    toLocationActive: true,
    ...patch,
  };
}

describe("collectTransferLines", () => {
  it("keeps a valid line and skips a blank one", () => {
    const result = collectTransferLines([
      line({ productId: "", fromLocationId: "", toLocationId: "", quantity: " " }),
      line(),
    ]);
    expect(result).toEqual({
      ok: true,
      lines: [{ productId: "p", fromLocationId: "a", toLocationId: "b", quantity: "1.0000" }],
    });
  });

  it("rejects each incomplete or illegal line", () => {
    expect(collectTransferLines([])).toMatchObject({ message: "lines must not be empty" });
    expect(collectTransferLines([line({ productId: "" })])).toMatchObject({
      message: "productId must not be blank",
    });
    expect(collectTransferLines([line({ fromLocationId: "" })])).toMatchObject({
      message: "fromLocationId must not be blank",
    });
    expect(collectTransferLines([line({ toLocationId: "" })])).toMatchObject({
      message: "toLocationId must not be blank",
    });
    expect(collectTransferLines([line({ quantity: " " })])).toMatchObject({
      message: "quantity must be a decimal string",
    });
    expect(collectTransferLines([line({ quantity: "0" })])).toMatchObject({
      message: "quantity must be greater than zero",
    });
    expect(collectTransferLines([line({ toLocationId: "a" })])).toMatchObject({
      message: "fromLocationId and toLocationId must be different",
    });
    expect(collectTransferLines([line({ productActive: false })])).toMatchObject({
      message: "Cannot transfer an inactive product",
    });
    expect(collectTransferLines([line({ toLocationActive: false })])).toMatchObject({
      message: "Cannot transfer from or to an inactive bin",
    });
    expect(collectTransferLines([line(), line()])).toMatchObject({
      message: "productId and fromLocationId must be unique on a transfer",
    });
  });

  it("rejects an inactive source bin and allows the same product from another bin", () => {
    expect(collectTransferLines([line({ fromLocationActive: false })])).toMatchObject({
      message: "Cannot transfer from or to an inactive bin",
    });
    expect(collectTransferLines([line(), line({ fromLocationId: "c" })])).toMatchObject({ ok: true });
    expect(collectTransferLines([line({ productActive: null })])).toMatchObject({ ok: true });
  });
});
