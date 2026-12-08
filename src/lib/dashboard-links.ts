export function purchaseOrderHref(status: string): string {
  return `/purchase-orders?poStatus=${status}`;
}

export function salesOrderHref(status: string, warehouseId: string | undefined): string {
  const params = new URLSearchParams({ soStatus: status });
  if (warehouseId) {
    params.set("warehouseId", warehouseId);
  }
  return `/sales-orders?${params.toString()}`;
}

export function transferHref(status: string): string {
  return `/transfers?trStatus=${status}`;
}

export function lowStockHref(): string {
  return "/stock/balances?lowStock=true";
}

export function lowStockRowHref(productId: string): string {
  return `/stock/balances?lowStock=true&productId=${encodeURIComponent(productId)}`;
}

export function movementsHref(): string {
  return "/stock/movements";
}

export function movementRowHref(movementId: string): string {
  return `/stock/movements?movementId=${encodeURIComponent(movementId)}`;
}

export function quantityClass(value: string): string {
  if (value.startsWith("-")) {
    return "text-light-error";
  }
  if (/^0+(\.0+)?$/.test(value)) {
    return "text-light-on-surface";
  }
  return "text-light-secondary";
}

export function missingCostChip(count: number): string | null {
  if (count > 0) {
    return `${count} products with stock but no standard cost.`;
  }
  return null;
}
