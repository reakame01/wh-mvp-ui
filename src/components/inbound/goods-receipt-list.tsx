"use client";

import { useRouter } from "next/navigation";
import { useLabels } from "@/components/inbound/purchase-order-list";
import {
  ListLayout,
  useMasterSearch,
  usePagedResource,
  writeListState,
  type SortOption,
} from "@/components/list/list-layout";
import { formatTimestamp } from "@/lib/api/master-data";
import {
  INBOUND_PAGE_SIZE,
  getPurchaseOrder,
  listGoodsReceipts,
  type PurchaseOrder,
} from "@/lib/api/inbound";

const SORT_OPTIONS: SortOption[] = [
  { value: "default", label: "Sort: Received (Newest)" },
  { value: "createdAt:asc", label: "Sort: Received (Oldest)" },
  { value: "number:asc", label: "Sort: Number (A–Z)" },
  { value: "number:desc", label: "Sort: Number (Z–A)" },
];

export function GoodsReceiptList() {
  const router = useRouter();
  const search = useMasterSearch();
  const listState = search.list();
  const purchaseOrderId = search.param("purchaseOrderId");
  const receipts = usePagedResource(
    {
      page: listState.page,
      pageSize: INBOUND_PAGE_SIZE,
      sort: listState.sort,
      search: listState.search,
      purchaseOrderId,
    },
    listGoodsReceipts,
  );
  const orders = useLabels(
    receipts.rows.map((row) => row.purchaseOrderId),
    loadPurchaseOrder,
  );

  return (
    <ListLayout
      title="Goods receipts"
      subtitle="Receipts posted against purchase orders."
      searchPlaceholder="Search GRN number"
      showStatus={false}
      sortOptions={SORT_OPTIONS}
      query={listState}
      onQueryChange={(next) => search.setList("", next)}
      onClear={() => {
        search.update((params) => {
          writeListState(params, "", { search: "", status: "ALL", sort: "default", page: 1 });
          params.delete("purchaseOrderId");
        });
      }}
      extraFilters={
        purchaseOrderId ? (
          <span className="font-mono text-mono-sm text-light-on-surface-variant">
            Purchase order {orders.get(purchaseOrderId)?.number ?? purchaseOrderId}
          </span>
        ) : null
      }
      meta={receipts.meta}
      loadState={receipts.loadState}
      errorMessage={receipts.errorMessage}
      rows={receipts.rows}
      rowKey={(row) => row.id}
      emptyLabel="No goods receipts match these filters."
      onRowClick={(row) => router.push(`/goods-receipts/${row.id}`)}
      columns={[
        {
          key: "number",
          header: "GRN number",
          render: (row) => <span className="font-mono text-mono-sm">{row.number}</span>,
        },
        {
          key: "purchaseOrder",
          header: "PO number",
          render: (row) => (
            <span className="font-mono text-mono-sm">
              {orders.get(row.purchaseOrderId)?.number ?? row.purchaseOrderId}
            </span>
          ),
        },
        {
          key: "received",
          header: "Received at",
          render: (row) => formatTimestamp(row.createdAt),
        },
        {
          key: "actor",
          header: "Created by",
          render: (row) => <span className="font-mono text-mono-sm">{row.createdByUserId}</span>,
        },
      ]}
    />
  );
}

function loadPurchaseOrder(id: string): Promise<PurchaseOrder | null> {
  return getPurchaseOrder(id).catch(() => null);
}
