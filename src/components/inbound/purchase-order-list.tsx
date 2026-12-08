"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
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
import { formatTimestamp, listSuppliers, type Contact } from "@/lib/api/master-data";
import {
  INBOUND_PAGE_SIZE,
  PURCHASE_ORDER_STATUSES,
  fetchSupplier,
  listPurchaseOrders,
  type PurchaseOrderStatus,
} from "@/lib/api/inbound";
import { useSessionStore } from "@/stores/session-store";

const SORT_OPTIONS: SortOption[] = [
  { value: "default", label: "Sort: Created (Newest)" },
  { value: "createdAt:asc", label: "Sort: Created (Oldest)" },
  { value: "number:asc", label: "Sort: Number (A–Z)" },
  { value: "number:desc", label: "Sort: Number (Z–A)" },
  { value: "status:asc", label: "Sort: Status (A–Z)" },
  { value: "expectedAt:asc", label: "Sort: Expected (Earliest)" },
  { value: "expectedAt:desc", label: "Sort: Expected (Latest)" },
];

const STATUS_TONE: Record<PurchaseOrderStatus, StatusTone> = {
  DRAFT: "neutral",
  ORDERED: "info",
  PARTIALLY_RECEIVED: "warning",
  RECEIVED: "success",
  CANCELLED: "error",
};

export function PurchaseOrderList() {
  const router = useRouter();
  const search = useMasterSearch();
  const listState = search.list();
  const poStatus = search.param("poStatus");
  const supplierId = search.param("supplierId");
  const canWrite = useSessionStore((state) => state.permissions.includes("inbound:write"));
  const orders = usePagedResource(
    {
      page: listState.page,
      pageSize: INBOUND_PAGE_SIZE,
      sort: listState.sort,
      search: listState.search,
      status: poStatus,
      supplierId,
    },
    listPurchaseOrders,
  );
  const suppliers = useLabels(
    [supplierId, ...orders.rows.map((row) => row.supplierId)],
    fetchSupplier,
  );
  const selectedSupplier = suppliers.get(supplierId);
  const selectedSupplierLabel = !supplierId
    ? ""
    : selectedSupplier
      ? supplierLabel(selectedSupplier)
      : suppliers.has(supplierId)
        ? supplierId
        : "";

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
      title="Purchase orders"
      subtitle="Draft, order, and receive stock from a supplier."
      searchPlaceholder="Search PO number"
      showStatus={false}
      sortOptions={SORT_OPTIONS}
      query={listState}
      onQueryChange={(next) => search.setList("", next)}
      onClear={() => {
        search.update((params) => {
          writeListState(params, "", { search: "", status: "ALL", sort: "default", page: 1 });
          params.delete("poStatus");
          params.delete("supplierId");
        });
      }}
      action={
        canWrite ? (
          <PrimaryButton onClick={() => router.push("/purchase-orders/new")}>
            New purchase order
          </PrimaryButton>
        ) : undefined
      }
      extraFilters={
        <>
          <select
            aria-label="Filter by purchase order status"
            value={poStatus}
            onChange={(event) => setFilter("poStatus", event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
          >
            <option value="">All statuses</option>
            {PURCHASE_ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <CatalogFilter
            ariaLabel="Filter by supplier"
            placeholder="All suppliers"
            selectedLabel={selectedSupplierLabel}
            onSearch={async (query) =>
              (await listSuppliers({ page: 1, pageSize: 100, search: query || undefined })).data.map(
                (supplier) => ({ value: supplier.id, label: supplierLabel(supplier) }),
              )
            }
            onSelect={(value) => setFilter("supplierId", value)}
            onClear={() => setFilter("supplierId", "")}
          />
        </>
      }
      meta={orders.meta}
      loadState={orders.loadState}
      errorMessage={orders.errorMessage}
      rows={orders.rows}
      rowKey={(row) => row.id}
      emptyLabel="No purchase orders match these filters."
      onRowClick={(row) => router.push(`/purchase-orders/${row.id}`)}
      columns={[
        {
          key: "number",
          header: "PO number",
          render: (row) => <span className="font-mono text-mono-sm">{row.number}</span>,
        },
        {
          key: "supplier",
          header: "Supplier",
          render: (row) => supplierName(suppliers.get(row.supplierId), row.supplierId),
        },
        {
          key: "status",
          header: "Status",
          render: (row) => <StatusBadge tone={STATUS_TONE[row.status]}>{row.status}</StatusBadge>,
        },
        {
          key: "expected",
          header: "Expected",
          render: (row) => (row.expectedAt ? formatTimestamp(row.expectedAt) : "—"),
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

export function supplierLabel(supplier: Contact): string {
  return `${supplier.code} · ${supplier.name}`;
}

export function supplierName(supplier: Contact | null | undefined, id: string): string {
  if (!id) {
    return "—";
  }
  return supplier ? supplier.name : id;
}

export function useLabels<T>(ids: string[], load: (id: string) => Promise<T | null>): Map<string, T | null> {
  const cacheKey = uniqueKey(ids);
  const cache = useRef(new Map<string, T | null>());
  const [labels, setLabels] = useState<Map<string, T | null>>(new Map());
  useEffect(() => {
    const missing = cacheKey.split(",").filter((id) => id && !cache.current.has(id));
    if (missing.length === 0) {
      return;
    }
    let cancelled = false;
    void Promise.all(missing.map(async (id) => [id, await load(id)] as const)).then((loaded) => {
      if (cancelled) {
        return;
      }
      for (const [id, value] of loaded) {
        cache.current.set(id, value);
      }
      setLabels(new Map(cache.current));
    });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, load]);
  return labels;
}

function uniqueKey(ids: string[]): string {
  return [...new Set(ids.filter(Boolean))].sort().join(",");
}
