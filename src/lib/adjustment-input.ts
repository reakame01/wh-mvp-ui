import { decimalToScaled, formatSignedDelta } from "@/lib/api/stock";

const SCALE = BigInt(10000);

export type AdjustmentMode = "delta" | "count";

export function normalizeQuantity(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.startsWith("+") ? trimmed.slice(1).trim() : trimmed;
}

export function quantityProblem(value: string, mode: AdjustmentMode): string | null {
  if (!/^-?\d+(\.\d+)?$/.test(value)) {
    return "quantity must be a decimal string";
  }
  const fraction = value.split(".")[1] ?? "";
  if (fraction.length > 4) {
    return "quantity supports at most 4 decimal places";
  }
  const scaled = decimalToScaled(value);
  if (scaled === null) {
    return "quantity must be a decimal string";
  }
  if (mode === "delta" && scaled === BigInt(0)) {
    return "quantityDelta must not be zero";
  }
  if (mode === "count" && scaled < BigInt(0)) {
    return "countedQuantity must not be negative";
  }
  return null;
}

export function countDelta(onHand: string, counted: string): bigint | null {
  const hand = decimalToScaled(onHand);
  const next = decimalToScaled(counted);
  if (hand === null || next === null) {
    return null;
  }
  return next - hand;
}

export function countPreview(onHand: string, counted: string): string | null {
  const normalized = normalizeQuantity(counted);
  const delta = countDelta(onHand, normalized);
  if (delta === null) {
    return null;
  }
  return `System ${onHand} → Counted ${normalized} (${formatSignedDelta(formatScaled(delta))})`;
}

export function belowReserved(onHand: string, reserved: string, delta: bigint): boolean {
  const hand = decimalToScaled(onHand);
  const held = decimalToScaled(reserved);
  if (hand === null || held === null) {
    return false;
  }
  return hand + delta < held;
}

function formatScaled(scaled: bigint): string {
  const negative = scaled < BigInt(0);
  const absolute = negative ? -scaled : scaled;
  const whole = absolute / SCALE;
  const fraction = (absolute % SCALE).toString().padStart(4, "0");
  const body = `${whole.toString()}.${fraction}`;
  return negative ? `-${body}` : body;
}
