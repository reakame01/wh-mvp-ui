export type BalanceEffect = {
  productId: string;
  locationId: string;
  beforeOnHand: string;
  beforeReserved: string;
  afterOnHand: string;
  afterReserved: string;
};

export function balanceEffects(metadata: Record<string, unknown> | null): BalanceEffect[] | null {
  if (!metadata || !Array.isArray(metadata.balances)) {
    return null;
  }
  return metadata.balances.map((item) => {
    const row = recordOf(item);
    const before = recordOf(row?.before);
    const after = recordOf(row?.after);
    return {
      productId: textOf(row?.productId),
      locationId: textOf(row?.locationId),
      beforeOnHand: textOf(before?.onHand),
      beforeReserved: textOf(before?.reserved),
      afterOnHand: textOf(after?.onHand),
      afterReserved: textOf(after?.reserved),
    };
  });
}

export function movementIdList(metadata: Record<string, unknown> | null): string[] | null {
  if (!metadata || !Array.isArray(metadata.movementIds)) {
    return null;
  }
  const ids = metadata.movementIds.filter((item): item is string => typeof item === "string");
  return ids.length > 0 ? ids : null;
}

function recordOf(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function textOf(value: unknown): string {
  return typeof value === "string" && value ? value : "—";
}
