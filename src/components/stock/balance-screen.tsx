"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CatalogFilter } from "@/components/stock/catalog-filter";
import { DrawerField, QuantityText, ReadDrawer } from "@/components/stock/read-drawer";
import { useCatalogLabels, useStockWarehouse } from "@/components/stock/use-catalog-labels";
import {
  ListLayout,
  usePagedResource,
  writeListState,
  type SortOption,
} from "@/components/list/list-layout";
import { StatusBadge } from "@/components/ui/status-badge";
import { errorText, formatTimestamp } from "@/lib/api/master-data";
import { useSessionStore } from "@/stores/session-store";
import {
  getStockBalance,
  isLowStock,
  listStockBalances,
  searchLocations,
  searchProducts,
  STOCK_PAGE_SIZE,
  type StockBalance,
} from "@/lib/api/stock";

const BALANCE_SORT: SortOption[] = [
  { value: "default", label: "Sort: Updated (Newest)" },
  { value: "updatedAt:asc", label: "Sort: Updated (Oldest)" },
  { value: "onHand:desc", label: "Sort: On hand (High)" },
  { value: "onHand:asc", label: "Sort: On hand (Low)" },
];

export function BalanceScreen() {
  const router = useRouter();
  const canWrite = useSessionStore((state) => state.permissions.includes("stock:write"));
  const { search, warehouseId, scopedWarehouse, locationId } = useStockWarehouse();
  const listState = search.list();
  const openAdjust = (nextProductId: string, nextLocationId: string) => {
    const params = new URLSearchParams({
      productId: nextProductId,
      locationId: nextLocationId,
    });
    router.push(`/stock/adjustments?${params.toString()}`);
  };

  const productId = search.param("productId");
  const lowStock = search.param("lowStock") === "true";
  const detailToken = useRef(0);
  const [selected, setSelected] = useState<StockBalance | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailPending, setDetailPending] = useState(false);

  const balances = usePagedResource(
    {
      page: listState.page,
      pageSize: STOCK_PAGE_SIZE,
      sort: listState.sort,
      productId,
      locationId,
      warehouseId: scopedWarehouse,
      lowStock,
    },
    listStockBalances,
    warehouseId,
  );
  const labels = useCatalogLabels(
    [...balances.rows.map((row) => row.productId), productId],
    [...balances.rows.map((row) => row.locationId), locationId],
  );

  const setFilter = (key: string, value: string) => {
    search.update((params) => {
      writeListState(params, "", { ...listState, page: 1 });
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });
  };

  const openBalance = (row: StockBalance) => {
    const token = detailToken.current + 1;
    detailToken.current = token;
    setSelected(row);
    setDetailError(null);
    setDetailPending(true);
    void getStockBalance(row.productId, row.locationId)
      .then((balance) => {
        if (detailToken.current === token) {
          setSelected(balance);
        }
      })
      .catch((error: unknown) => {
        if (detailToken.current === token) {
          setDetailError(errorText(error));
        }
      })
      .finally(() => {
        if (detailToken.current === token) {
          setDetailPending(false);
        }
      });
  };

  const product = labels.product(productId);
  const selectedProduct = product ? `${product.sku} · ${product.name}` : productId;
  const selectedBin = locationId ? labels.binCode(locationId) : "";
  const selectedRow = selected;

  return (
    <>
      <ListLayout
        title="Stock balances"
        subtitle="On-hand, reserved, and available quantities for each product and bin."
        showSearch={false}
        showStatus={false}
        sortOptions={BALANCE_SORT}
        query={listState}
        onQueryChange={(next) => search.setList("", next)}
        onClear={() => {
          search.update((params) => {
            writeListState(params, "", { search: "", status: "ALL", sort: "default", page: 1 });
            params.delete("productId");
            params.delete("locationId");
            params.delete("lowStock");
          });
        }}
        extraFilters={
          <>
            <CatalogFilter
              ariaLabel="Filter by product"
              placeholder="All products"
              selectedLabel={selectedProduct}
              onSearch={async (query) =>
                (await searchProducts(query)).map((item) => ({
                  value: item.id,
                  label: `${item.sku} · ${item.name}`,
                }))
              }
              onSelect={(value) => setFilter("productId", value)}
              onClear={() => setFilter("productId", "")}
            />
            <CatalogFilter
              ariaLabel="Filter by bin"
              placeholder="All bins"
              selectedLabel={locationId ? selectedBin : ""}
              onSearch={async (query) =>
                (await searchLocations(query, scopedWarehouse)).map((item) => ({
                  value: item.id,
                  label: item.code,
                }))
              }
              onSelect={(value) => setFilter("locationId", value)}
              onClear={() => setFilter("locationId", "")}
            />
            <label className="inline-flex items-center gap-2 font-label text-label-md text-light-on-surface">
              <input
                type="checkbox"
                checked={lowStock}
                aria-label="Low stock only"
                onChange={(event) => setFilter("lowStock", event.target.checked ? "true" : "")}
                className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
              />
              Low stock only
            </label>
          </>
        }
        meta={balances.meta}
        loadState={balances.loadState}
        errorMessage={balances.errorMessage}
        rows={balances.rows}
        rowKey={(row) => `${row.productId}:${row.locationId}`}
        emptyLabel="No stock balances match these filters."
        onRowClick={openBalance}
        columns={[
          {
            key: "sku",
            header: "SKU",
            render: (row) => (
              <span className="font-mono text-mono-sm">{labels.product(row.productId)?.sku ?? row.productId}</span>
            ),
          },
          {
            key: "name",
            header: "Product",
            render: (row) => labels.product(row.productId)?.name ?? row.productId,
          },
          {
            key: "warehouse",
            header: "Warehouse",
            render: (row) => (
              <span className="font-mono text-mono-sm">{labels.warehouseCode(row.locationId)}</span>
            ),
          },
          {
            key: "bin",
            header: "Bin",
            render: (row) => <span className="font-mono text-mono-sm">{labels.binCode(row.locationId)}</span>,
          },
          { key: "onHand", header: "On hand", align: "right", render: (row) => <QuantityText value={row.onHand} /> },
          { key: "reserved", header: "Reserved", align: "right", render: (row) => <QuantityText value={row.reserved} /> },
          {
            key: "available",
            header: "Available",
            align: "right",
            render: (row) => <QuantityText value={row.available} />,
          },
          { key: "updated", header: "Updated", render: (row) => formatTimestamp(row.updatedAt) },
          {
            key: "low",
            header: "Low",
            render: (row) => {
              const reorderPoint = labels.product(row.productId)?.reorderPoint;
              if (!reorderPoint || !isLowStock(row.onHand, reorderPoint)) {
                return <span className="text-light-on-surface-variant">—</span>;
              }
              return <StatusBadge tone="warning">Low</StatusBadge>;
            },
          },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (row) => (
              <span className="inline-flex gap-2">
                <button
                  type="button"
                  className="rounded border border-light-outline-variant px-2.5 py-1 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                  onClick={(event) => {
                    event.stopPropagation();
                    const params = new URLSearchParams({
                      productId: row.productId,
                      locationId: row.locationId,
                    });
                    router.push(`/stock/movements?${params.toString()}`);
                  }}
                >
                  View movements
                </button>
                {canWrite ? (
                  <button
                    type="button"
                    className="rounded border border-light-outline-variant px-2.5 py-1 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                    onClick={(event) => {
                      event.stopPropagation();
                      openAdjust(row.productId, row.locationId);
                    }}
                  >
                    Adjust
                  </button>
                ) : null}
              </span>
            ),
          },
        ]}
      />
      <ReadDrawer
        open={selectedRow !== null}
        title={selectedRow ? (labels.product(selectedRow.productId)?.sku ?? selectedRow.productId) : "Balance"}
        subtitle={selectedRow ? labels.product(selectedRow.productId)?.name : undefined}
        onClose={() => setSelected(null)}
      >
        {detailPending ? <p className="font-body text-body-md text-light-on-surface-variant">Loading…</p> : null}
        {detailError ? (
          <p role="alert" className="font-body text-body-md text-light-error">
            {detailError}
          </p>
        ) : null}
        {selectedRow && !detailError ? (
          <dl className="grid grid-cols-2 gap-4">
            <DrawerField label="Warehouse">
              <span className="font-mono text-mono-sm">{labels.warehouseCode(selectedRow.locationId)}</span>
            </DrawerField>
            <DrawerField label="Bin">
              <span className="font-mono text-mono-sm">{labels.binCode(selectedRow.locationId)}</span>
            </DrawerField>
            <DrawerField label="On hand">
              <QuantityText value={selectedRow.onHand} />
            </DrawerField>
            <DrawerField label="Reserved">
              <QuantityText value={selectedRow.reserved} />
            </DrawerField>
            <DrawerField label="Available">
              <QuantityText value={selectedRow.available} />
            </DrawerField>
            <DrawerField label="Reorder point">
              <span className="font-mono text-mono-sm">
                {labels.product(selectedRow.productId)?.reorderPoint ?? "—"}
              </span>
            </DrawerField>
            <DrawerField label="Updated">{formatTimestamp(selectedRow.updatedAt)}</DrawerField>
          </dl>
        ) : null}
        {selectedRow && canWrite ? (
          <button
            type="button"
            className="mt-4 w-fit rounded border border-light-outline-variant px-2.5 py-1 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            onClick={() => openAdjust(selectedRow.productId, selectedRow.locationId)}
          >
            Adjust
          </button>
        ) : null}
      </ReadDrawer>
    </>
  );
}
