import { describe, expect, it } from "vitest";
import {
  belowReserved,
  countDelta,
  countPreview,
  normalizeQuantity,
  quantityProblem,
} from "@/lib/adjustment-input";

describe("adjustment input", () => {
  it("strips one leading plus", () => {
    expect(normalizeQuantity(" +1.5000 ")).toBe("1.5000");
    expect(normalizeQuantity(" -1 ")).toBe("-1");
  });

  it("rejects a non-decimal, a long fraction, a zero delta, and a negative count", () => {
    expect(quantityProblem("abc", "delta")).toBe("quantity must be a decimal string");
    expect(quantityProblem("1.23456", "delta")).toBe("quantity supports at most 4 decimal places");
    expect(quantityProblem("0", "delta")).toBe("quantityDelta must not be zero");
    expect(quantityProblem("-1", "count")).toBe("countedQuantity must not be negative");
    expect(quantityProblem("1.5000", "delta")).toBeNull();
    expect(quantityProblem("0", "count")).toBeNull();
  });

  it("previews the count and blocks a result below reserved", () => {
    expect(countDelta("2.0000", "1.5000")).toBe(BigInt(-5000));
    expect(countDelta("nope", "1")).toBeNull();
    expect(countPreview("2.0000", "+1.5000")).toBe("System 2.0000 → Counted 1.5000 (-0.5000)");
    expect(countPreview("2.0000", "nope")).toBeNull();
    expect(belowReserved("2.0000", "1.0000", BigInt(-15000))).toBe(true);
    expect(belowReserved("2.0000", "1.0000", BigInt(-5000))).toBe(false);
    expect(belowReserved("nope", "1.0000", BigInt(-1))).toBe(false);
  });

  it("accepts exactly four decimal places and previews an increase", () => {
    expect(quantityProblem("1.2345", "delta")).toBeNull();
    expect(countPreview("1.0000", "2")).toBe("System 1.0000 → Counted 2 (+1.0000)");
    expect(belowReserved("nope", "nope", BigInt(0))).toBe(false);
  });
});
