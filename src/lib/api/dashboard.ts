import { apiRequest } from "@/lib/api/client";

export type DashboardLowStockItem = {
  productId: string;
  sku: string;
  name: string;
  available: string;
  reorderPoint: string;
};

export type DashboardMovement = {
  id: string;
  type: string;
  quantityDelta: string;
  productId: string;
  sku: string;
  locationId: string;
  locationCode: string;
  createdAt: string;
};

export type DashboardSummary = {
  asOf: string;
  currency: "THB";
  warehouseId: string | null;
  stockValue: {
    onHand: string;
    inTransit: string;
    productsWithStockWithoutCost: number;
  };
  lowStock: {
    count: number;
    items: DashboardLowStockItem[];
  };
  recentMovements: DashboardMovement[];
  openDocuments: {
    purchaseOrders: {
      ORDERED: number;
      PARTIALLY_RECEIVED: number;
    };
    salesOrders: {
      CONFIRMED: number;
      ALLOCATED: number;
      PICKED: number;
    };
    transfers: {
      DRAFT: number;
      IN_TRANSIT: number;
    };
  };
};

export function getDashboardSummary(warehouseId?: string): Promise<DashboardSummary> {
  const params = new URLSearchParams();
  if (warehouseId) {
    params.set("warehouseId", warehouseId);
  }
  const query = params.toString();
  return apiRequest<DashboardSummary>(`/dashboard/summary${query ? `?${query}` : ""}`);
}
