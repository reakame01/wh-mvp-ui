"use client";

import { useEffect, useRef, useState } from "react";
import { useMasterSearch } from "@/components/list/list-layout";
import {
  listEveryPage,
  listWarehouses,
  PICKER_PAGE_SIZE,
  type Location,
  type Product,
  type Warehouse,
} from "@/lib/api/master-data";
import { fetchLocation, fetchProduct } from "@/lib/api/stock";
import { ALL_WAREHOUSES, useSessionStore } from "@/stores/session-store";

export function useStockWarehouse() {
  const warehouseId = useSessionStore((state) => state.warehouseId);
  const search = useMasterSearch();
  const urlLocationId = search.param("locationId");
  const updateRef = useRef(search.update);
  const [seenWarehouse, setSeenWarehouse] = useState(warehouseId);
  const [droppingBin, setDroppingBin] = useState(false);

  if (seenWarehouse !== warehouseId) {
    setSeenWarehouse(warehouseId);
    setDroppingBin(true);
  } else if (droppingBin && urlLocationId === "") {
    setDroppingBin(false);
  }

  useEffect(() => {
    updateRef.current = search.update;
  });

  useEffect(() => {
    if (!droppingBin) {
      return;
    }
    updateRef.current((params) => {
      params.delete("locationId");
      params.delete("page");
    });
  }, [droppingBin]);

  return {
    search,
    warehouseId,
    scopedWarehouse: warehouseId === ALL_WAREHOUSES ? undefined : warehouseId,
    locationId: droppingBin || seenWarehouse !== warehouseId ? "" : urlLocationId,
  };
}

export function useCatalogLabels(productIds: string[], locationIds: string[]) {
  const products = useRef(new Map<string, Product | null>());
  const locations = useRef(new Map<string, Location | null>());
  const warehouses = useRef(new Map<string, Warehouse>());
  const [tick, setTick] = useState(0);
  const productKey = uniqueKey(productIds);
  const locationKey = uniqueKey(locationIds);

  useEffect(() => {
    let cancelled = false;
    const missingProducts = splitKey(productKey).filter((id) => !products.current.has(id));
    const missingLocations = splitKey(locationKey).filter((id) => !locations.current.has(id));
    if (missingProducts.length === 0 && missingLocations.length === 0 && warehouses.current.size > 0) {
      return;
    }
    void (async () => {
      if (warehouses.current.size === 0) {
        const loaded = await listEveryPage((page) =>
          listWarehouses({ page, pageSize: PICKER_PAGE_SIZE }),
        ).catch(() => [] as Warehouse[]);
        if (cancelled) {
          return;
        }
        for (const warehouse of loaded) {
          warehouses.current.set(warehouse.id, warehouse);
        }
      }
      await Promise.all([
        ...missingProducts.map(async (id) => {
          const product = await fetchProduct(id);
          if (!cancelled) {
            products.current.set(id, product);
          }
        }),
        ...missingLocations.map(async (id) => {
          const location = await fetchLocation(id);
          if (!cancelled) {
            locations.current.set(id, location);
          }
        }),
      ]);
      if (!cancelled) {
        setTick((value) => value + 1);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locationKey, productKey]);

  return {
    tick,
    product(id: string): Product | null | undefined {
      return products.current.get(id);
    },
    location(id: string): Location | null | undefined {
      return locations.current.get(id);
    },
    warehouseCode(locationId: string): string {
      const location = locations.current.get(locationId);
      if (!location) {
        return locationId;
      }
      return warehouses.current.get(location.warehouseId)?.code ?? location.warehouseId;
    },
    binCode(locationId: string): string {
      return locations.current.get(locationId)?.code ?? locationId;
    },
  };
}

function uniqueKey(ids: string[]): string {
  return [...new Set(ids.filter(Boolean))].sort().join(",");
}

function splitKey(key: string): string[] {
  return key ? key.split(",") : [];
}
