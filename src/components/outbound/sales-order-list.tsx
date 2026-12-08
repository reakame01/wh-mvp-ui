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
import { formatTimestamp, listCustomers, listWarehouses, type Contact, type Warehouse } from "@/lib/api/master-data";
import {
  OUTBOUND_PAGE_SIZE,
  SALES_ORDER_STATUSES,
  fetchCustomer,
  fetchWarehouse,
  listSalesOrders,
  type SalesOrderStatus,
} from "@/lib/api/outbound";
import { useSessionStore } from "@/stores/session-store";

const SORT_OPTIONS: SortOption[] = [
  { value: "default", label: "Sort: Created (Newest)" },
  { value: "createdAt:asc", label: "Sort: Created (Oldest)" },
  { value: "number:asc", label: "Sort: Number (A–Z)" },
  { value: "number:desc", label: "Sort: Number (Z–A)" },
  { value: "status:asc", label: "Sort: Status (A–Z)" },
  { value: "status:desc", label: "Sort: Status (Z–A)" },
  { value: "requestedShipAt:asc", label: "Sort: Requested ship (Earliest)" },
  { value: "requestedShipAt:desc", label: "Sort: Requested ship (Latest)" },
];

const STATUS_TONE: Record<SalesOrderStatus, StatusTone> = {
  DRAFT: "neutral",
  CONFIRMED: "info",
  ALLOCATED: "info",
  PICKED: "warning",
  SHIPPED: "success",
  CANCELLED: "error",
};

export function SalesOrderList() {
  const router = useRouter();
  const search = useMasterSearch();
  const listState = search.list();
  const soStatus = search.param("soStatus");
  const customerId = search.param("customerId");
  const warehouseId = search.param("warehouseId");
  const canWrite = useSessionStore((state) => state.permissions.includes("outbound:write"));
  const orders = usePagedResource(
    {
      page: listState.page,
      pageSize: OUTBOUND_PAGE_SIZE,
      sort: listState.sort,
      search: listState.search,
      status: soStatus,
      customerId,
      warehouseId,
    },
    listSalesOrders,
  );
  const customers = useLabels(
    [customerId, ...orders.rows.map((row) => row.customerId)],
    fetchCustomer,
  );
  const warehouses = useLabels(
    [warehouseId, ...orders.rows.map((row) => row.warehouseId)],
    fetchWarehouse,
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

  return (
    <ListLayout
      title="Sales orders"
      subtitle="Draft, allocate, pick, and ship customer orders."
      searchPlaceholder="Search SO number"
      showStatus={false}
      sortOptions={SORT_OPTIONS}
      query={listState}
      onQueryChange={(next) => search.setList("", next)}
      onClear={() => {
        search.update((params) => {
          writeListState(params, "", { search: "", status: "ALL", sort: "default", page: 1 });
          params.delete("soStatus");
          params.delete("customerId");
          params.delete("warehouseId");
        });
      }}
      action={
        canWrite ? (
          <PrimaryButton onClick={() => router.push("/sales-orders/new")}>New sales order</PrimaryButton>
        ) : undefined
      }
      extraFilters={
        <>
          <select
            aria-label="Filter by sales order status"
            value={soStatus}
            onChange={(event) => setFilter("soStatus", event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
          >
            <option value="">All statuses</option>
            {SALES_ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <CatalogFilter
            ariaLabel="Filter by customer"
            placeholder="All customers"
            selectedLabel={partyLabel(customers.get(customerId), customerId)}
            onSearch={async (query) =>
              (await listCustomers({ page: 1, pageSize: 100, search: query || undefined })).data.map((customer) => ({
                value: customer.id,
                label: contactLabel(customer),
              }))
            }
            onSelect={(value) => setFilter("customerId", value)}
            onClear={() => setFilter("customerId", "")}
          />
          <CatalogFilter
            ariaLabel="Filter by warehouse"
            placeholder="All warehouses"
            selectedLabel={partyLabel(warehouses.get(warehouseId), warehouseId)}
            onSearch={async (query) =>
              (await listWarehouses({ page: 1, pageSize: 100, search: query || undefined })).data.map((warehouse) => ({
                value: warehouse.id,
                label: warehouseLabel(warehouse),
              }))
            }
            onSelect={(value) => setFilter("warehouseId", value)}
            onClear={() => setFilter("warehouseId", "")}
          />
        </>
      }
      meta={orders.meta}
      loadState={orders.loadState}
      errorMessage={orders.errorMessage}
      rows={orders.rows}
      rowKey={(row) => row.id}
      emptyLabel="No sales orders match these filters."
      onRowClick={(row) => router.push(`/sales-orders/${row.id}`)}
      columns={[
        {
          key: "number",
          header: "SO number",
          render: (row) => <span className="font-mono text-mono-sm">{row.number}</span>,
        },
        {
          key: "customer",
          header: "Customer",
          render: (row) => partyName(customers.get(row.customerId), row.customerId),
        },
        {
          key: "warehouse",
          header: "Warehouse",
          render: (row) => partyName(warehouses.get(row.warehouseId), row.warehouseId),
        },
        {
          key: "status",
          header: "Status",
          render: (row) => <StatusBadge tone={STATUS_TONE[row.status]}>{row.status}</StatusBadge>,
        },
        {
          key: "requested",
          header: "Requested ship",
          render: (row) => (row.requestedShipAt ? formatTimestamp(row.requestedShipAt) : "—"),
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

export function contactLabel(contact: Contact): string {
  return `${contact.code} · ${contact.name}`;
}

export function warehouseLabel(warehouse: Warehouse): string {
  return `${warehouse.code} · ${warehouse.name}`;
}

export { STATUS_TONE };

function partyLabel(party: { code: string; name: string } | null | undefined, id: string): string {
  if (!id) {
    return "";
  }
  if (party) {
    return `${party.code} · ${party.name}`;
  }
  return id;
}

function partyName(party: { name: string } | null | undefined, id: string): string {
  if (!id) {
    return "—";
  }
  return party ? party.name : id;
}
