"use client";

import { useRouter } from "next/navigation";
import { useLabels } from "@/components/inbound/purchase-order-list";
import { CatalogFilter } from "@/components/stock/catalog-filter";
import {
  ListLayout,
  useMasterSearch,
  usePagedResource,
  writeListState,
  type SortOption,
} from "@/components/list/list-layout";
import { PrimaryButton } from "@/components/master/record-drawer";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { formatTimestamp, listWarehouses, type Warehouse } from "@/lib/api/master-data";
import { fetchProduct, searchProducts } from "@/lib/api/stock";
import {
  TRANSFER_PAGE_SIZE,
  TRANSFER_STATUSES,
  fetchWarehouse,
  listTransfers,
  type TransferStatus,
} from "@/lib/api/transfer";
import { useSessionStore } from "@/stores/session-store";

const SORT_OPTIONS: SortOption[] = [
  { value: "default", label: "Sort: Created (Newest)" },
  { value: "createdAt:asc", label: "Sort: Created (Oldest)" },
  { value: "number:asc", label: "Sort: Number (A–Z)" },
  { value: "number:desc", label: "Sort: Number (Z–A)" },
  { value: "status:asc", label: "Sort: Status (A–Z)" },
  { value: "status:desc", label: "Sort: Status (Z–A)" },
];

const STATUS_TONE: Record<TransferStatus, StatusTone> = {
  DRAFT: "neutral",
  IN_TRANSIT: "info",
  RECEIVED: "success",
  CANCELLED: "error",
};

export function TransferList() {
  const router = useRouter();
  const search = useMasterSearch();
  const listState = search.list();
  const trStatus = search.param("trStatus");
  const fromWarehouseId = search.param("fromWarehouseId");
  const toWarehouseId = search.param("toWarehouseId");
  const productId = search.param("productId");
  const canWrite = useSessionStore((state) => state.permissions.includes("transfer:write"));
  const transfers = usePagedResource(
    {
      page: listState.page,
      pageSize: TRANSFER_PAGE_SIZE,
      sort: listState.sort,
      search: listState.search,
      status: trStatus,
      fromWarehouseId,
      toWarehouseId,
      productId,
    },
    listTransfers,
  );
  const warehouseIds = [
    fromWarehouseId,
    toWarehouseId,
    ...transfers.rows.flatMap((row) => [row.fromWarehouseId, row.toWarehouseId]),
  ];
  const warehouses = useLabels(warehouseIds, fetchWarehouse);
  const products = useLabels([productId], fetchProduct);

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

  return (
    <ListLayout
      title="Transfers"
      subtitle="Move stock between bins. The same warehouse is allowed."
      searchPlaceholder="Search transfer number"
      showStatus={false}
      sortOptions={SORT_OPTIONS}
      query={listState}
      onQueryChange={(next) => search.setList("", next)}
      onClear={() => {
        search.update((params) => {
          writeListState(params, "", { search: "", status: "ALL", sort: "default", page: 1 });
          params.delete("trStatus");
          params.delete("fromWarehouseId");
          params.delete("toWarehouseId");
          params.delete("productId");
        });
      }}
      action={
        canWrite ? (
          <PrimaryButton onClick={() => router.push("/transfers/new")}>New transfer</PrimaryButton>
        ) : undefined
      }
      extraFilters={
        <>
          <select
            aria-label="Filter by transfer status"
            value={trStatus}
            onChange={(event) => setFilter("trStatus", event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
          >
            <option value="">All statuses</option>
            {TRANSFER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <CatalogFilter
            ariaLabel="Filter by source warehouse"
            placeholder="All source warehouses"
            selectedLabel={warehouseLabel(warehouses.get(fromWarehouseId), fromWarehouseId)}
            onSearch={(query) => warehouseOptions(query)}
            onSelect={(value) => setFilter("fromWarehouseId", value)}
            onClear={() => setFilter("fromWarehouseId", "")}
          />
          <CatalogFilter
            ariaLabel="Filter by destination warehouse"
            placeholder="All destination warehouses"
            selectedLabel={warehouseLabel(warehouses.get(toWarehouseId), toWarehouseId)}
            onSearch={(query) => warehouseOptions(query)}
            onSelect={(value) => setFilter("toWarehouseId", value)}
            onClear={() => setFilter("toWarehouseId", "")}
          />
          <CatalogFilter
            ariaLabel="Filter by product"
            placeholder="All products"
            selectedLabel={productLabel(products.get(productId), productId)}
            onSearch={async (query) =>
              (await searchProducts(query)).map((product) => ({
                value: product.id,
                label: `${product.sku} · ${product.name}`,
              }))
            }
            onSelect={(value) => setFilter("productId", value)}
            onClear={() => setFilter("productId", "")}
          />
        </>
      }
      meta={transfers.meta}
      loadState={transfers.loadState}
      errorMessage={transfers.errorMessage}
      rows={transfers.rows}
      rowKey={(row) => row.id}
      emptyLabel="No transfers match these filters."
      onRowClick={(row) => router.push(`/transfers/${row.id}`)}
      columns={[
        {
          key: "number",
          header: "Transfer number",
          render: (row) => <span className="font-mono text-mono-sm">{row.number}</span>,
        },
        {
          key: "from",
          header: "From warehouse",
          render: (row) => warehouseName(warehouses.get(row.fromWarehouseId), row.fromWarehouseId),
        },
        {
          key: "to",
          header: "To warehouse",
          render: (row) => warehouseName(warehouses.get(row.toWarehouseId), row.toWarehouseId),
        },
        {
          key: "status",
          header: "Status",
          render: (row) => <StatusBadge tone={STATUS_TONE[row.status]}>{row.status}</StatusBadge>,
        },
        {
          key: "created",
          header: "Created",
          render: (row) => formatTimestamp(row.createdAt),
        },
      ]}
    />
  );
}

export function warehouseLabel(warehouse: Warehouse | null | undefined, id: string): string {
  if (!id) {
    return "";
  }
  return warehouse ? `${warehouse.code} · ${warehouse.name}` : id;
}

export { STATUS_TONE };

function warehouseName(warehouse: Warehouse | null | undefined, id: string): string {
  if (!id) {
    return "—";
  }
  return warehouse ? warehouse.name : id;
}

function productLabel(product: { sku: string; name: string } | null | undefined, id: string): string {
  if (!id) {
    return "";
  }
  return product ? `${product.sku} · ${product.name}` : id;
}

async function warehouseOptions(query: string): Promise<{ value: string; label: string }[]> {
  const page = await listWarehouses({ page: 1, pageSize: 100, search: query || undefined });
  return page.data.map((warehouse) => ({
    value: warehouse.id,
    label: `${warehouse.code} · ${warehouse.name}`,
  }));
}
