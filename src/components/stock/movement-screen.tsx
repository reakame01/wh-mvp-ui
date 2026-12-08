"use client";

import { useEffect, useRef, useState } from "react";
import { CatalogFilter } from "@/components/stock/catalog-filter";
import { DrawerField, QuantityText, ReadDrawer } from "@/components/stock/read-drawer";
import { useCatalogLabels, useStockWarehouse } from "@/components/stock/use-catalog-labels";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { showToast } from "@/components/ui/toast";
import {
  ListLayout,
  usePagedResource,
  writeListState,
  type SortOption,
} from "@/components/list/list-layout";
import { StatusBadge } from "@/components/ui/status-badge";
import { errorText, formatTimestamp } from "@/lib/api/master-data";
import {
  getStockMovement,
  linkedDocumentId,
  listStockMovements,
  reverseAdjustment,
  MOVEMENT_TYPES,
  REASON_CODES,
  searchLocations,
  searchProducts,
  STOCK_PAGE_SIZE,
  type StockMovement,
} from "@/lib/api/stock";
import { useSessionStore } from "@/stores/session-store";

const REVERSAL_NOTE_MAX = 500;

const MOVEMENT_SORT: SortOption[] = [
  { value: "default", label: "Sort: Created (Newest)" },
  { value: "createdAt:asc", label: "Sort: Created (Oldest)" },
  { value: "quantityDelta:desc", label: "Sort: Quantity (High)" },
  { value: "quantityDelta:asc", label: "Sort: Quantity (Low)" },
];

const DATE_INPUT =
  "rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary";

export function MovementScreen() {
  const canWrite = useSessionStore((state) => state.permissions.includes("stock:write"));
  const { search, warehouseId, scopedWarehouse, locationId } = useStockWarehouse();
  const listState = search.list();
  const productId = search.param("productId");
  const linkedMovementId = search.param("movementId");
  const type = search.param("type");
  const reasonCode = search.param("reasonCode");
  const createdFrom = search.param("createdFrom");
  const createdTo = search.param("createdTo");
  const detailToken = useRef(0);
  const openedLink = useRef("");
  const [movement, setMovement] = useState<StockMovement | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailPending, setDetailPending] = useState(false);
  const [reversing, setReversing] = useState(false);
  const [reverseNote, setReverseNote] = useState("");
  const [reverseError, setReverseError] = useState<string | null>(null);
  const [reversePending, setReversePending] = useState(false);

  const movements = usePagedResource(
    {
      page: listState.page,
      pageSize: STOCK_PAGE_SIZE,
      sort: listState.sort,
      productId,
      locationId,
      warehouseId: scopedWarehouse,
      type,
      reasonCode,
      createdFrom,
      createdTo,
    },
    listStockMovements,
    warehouseId,
  );
  const labels = useCatalogLabels(
    [...movements.rows.map((row) => row.productId), productId, movement?.productId ?? ""],
    [...movements.rows.map((row) => row.locationId), locationId, movement?.locationId ?? ""],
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

  const openMovement = (id: string) => {
    const token = detailToken.current + 1;
    detailToken.current = token;
    setReversing(false);
    setDetailError(null);
    setDetailPending(true);
    setMovement(null);
    void getStockMovement(id)
      .then((row) => {
        if (detailToken.current === token) {
          setMovement(row);
        }
      })
      .catch((error: unknown) => {
        if (detailToken.current === token) {
          setMovement(null);
          setDetailError(errorText(error));
        }
      })
      .finally(() => {
        if (detailToken.current === token) {
          setDetailPending(false);
        }
      });
  };

  useEffect(() => {
    if (!linkedMovementId) {
      openedLink.current = "";
      return;
    }
    if (openedLink.current === linkedMovementId) {
      return;
    }
    openedLink.current = linkedMovementId;
    openMovement(linkedMovementId);
  }, [linkedMovementId]);

  const closeMovement = () => {
    detailToken.current += 1;
    openedLink.current = linkedMovementId;
    setReversing(false);
    setMovement(null);
    setDetailError(null);
    setDetailPending(false);
    if (linkedMovementId) {
      search.update((params) => {
        params.delete("movementId");
      });
    }
  };

  const confirmReverse = () => {
    if (!movement || reversePending) {
      return;
    }
    const trimmed = reverseNote.trim();
    if (trimmed.length < 1 || trimmed.length > REVERSAL_NOTE_MAX) {
      setReverseError("note is required and must be at most 500 characters");
      return;
    }
    const targetId = movement.id;
    setReversePending(true);
    setReverseError(null);
    void reverseAdjustment(targetId, trimmed)
      .then(() => {
        showToast(`Reversed adjustment ${targetId}`);
        setReversing(false);
        setReverseNote("");
        openMovement(targetId);
      })
      .catch((caught: unknown) => {
        setReverseError(errorText(caught));
      })
      .finally(() => {
        setReversePending(false);
      });
  };

  const product = labels.product(productId);
  const documentId = movement ? linkedDocumentId(movement) : null;
  const canReverse = Boolean(
    canWrite &&
      movement &&
      movement.type === "ADJUSTMENT" &&
      !movement.reversesMovementId &&
      !movement.reversedByMovementId,
  );

  return (
    <>
      <ListLayout
        title="Stock movements"
        subtitle="Append-only ledger of receipts, issues, transfers, and adjustments."
        showSearch={false}
        showStatus={false}
        sortOptions={MOVEMENT_SORT}
        query={listState}
        onQueryChange={(next) => search.setList("", next)}
        onClear={() => {
          search.update((params) => {
            writeListState(params, "", { search: "", status: "ALL", sort: "default", page: 1 });
            for (const key of ["productId", "locationId", "type", "reasonCode", "createdFrom", "createdTo"]) {
              params.delete(key);
            }
          });
        }}
        extraFilters={
          <>
            <select
              aria-label="Filter by movement type"
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              value={type}
              onChange={(event) => setFilter("type", event.target.value)}
            >
              <option value="">All types</option>
              {MOVEMENT_TYPES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by reason code"
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              value={reasonCode}
              onChange={(event) => setFilter("reasonCode", event.target.value)}
            >
              <option value="">All reasons</option>
              {REASON_CODES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <CatalogFilter
              ariaLabel="Filter by product"
              placeholder="All products"
              selectedLabel={product ? `${product.sku} · ${product.name}` : productId}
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
              selectedLabel={locationId ? labels.binCode(locationId) : ""}
              onSearch={async (query) =>
                (await searchLocations(query, scopedWarehouse)).map((item) => ({
                  value: item.id,
                  label: item.code,
                }))
              }
              onSelect={(value) => setFilter("locationId", value)}
              onClear={() => setFilter("locationId", "")}
            />
            <input
              type="date"
              aria-label="From date"
              value={createdFrom}
              onChange={(event) => setFilter("createdFrom", event.target.value)}
              className={DATE_INPUT}
            />
            <input
              type="date"
              aria-label="To date"
              value={createdTo}
              onChange={(event) => setFilter("createdTo", event.target.value)}
              className={DATE_INPUT}
            />
          </>
        }
        meta={movements.meta}
        loadState={movements.loadState}
        errorMessage={movements.errorMessage}
        rows={movements.rows}
        rowKey={(row) => row.id}
        emptyLabel="No stock movements match these filters."
        onRowClick={(row) => openMovement(row.id)}
        columns={[
          { key: "time", header: "When", render: (row) => formatTimestamp(row.createdAt) },
          {
            key: "type",
            header: "Type",
            render: (row) => <StatusBadge tone="info">{row.type}</StatusBadge>,
          },
          {
            key: "sku",
            header: "SKU",
            render: (row) => (
              <span className="font-mono text-mono-sm">{labels.product(row.productId)?.sku ?? row.productId}</span>
            ),
          },
          {
            key: "bin",
            header: "Bin",
            render: (row) => (
              <span className="font-mono text-mono-sm">
                {labels.warehouseCode(row.locationId)} · {labels.binCode(row.locationId)}
              </span>
            ),
          },
          {
            key: "delta",
            header: "Quantity",
            align: "right",
            render: (row) => <QuantityText value={row.quantityDelta} signed />,
          },
          { key: "reason", header: "Reason", render: (row) => row.reasonCode ?? "—" },
          {
            key: "document",
            header: "Document",
            render: (row) => (
              <span className="font-mono text-mono-sm">{linkedDocumentId(row) ?? "—"}</span>
            ),
          },
          {
            key: "actor",
            header: "Created by",
            render: (row) => <span className="font-mono text-mono-sm">{row.createdByUserId}</span>,
          },
        ]}
      />
      <ReadDrawer
        open={movement !== null || detailError !== null || detailPending}
        title={movement?.id ?? "Movement"}
        subtitle={movement ? formatTimestamp(movement.createdAt) : undefined}
        onClose={closeMovement}
      >
        {detailPending ? <p className="font-body text-body-md text-light-on-surface-variant">Loading…</p> : null}
        {detailError ? (
          <p role="alert" className="font-body text-body-md text-light-error">
            {detailError}
          </p>
        ) : null}
        {movement ? (
          <dl className="grid grid-cols-2 gap-4">
            <DrawerField label="Type">
              <span className="font-mono text-mono-sm">{movement.type}</span>
            </DrawerField>
            <DrawerField label="Quantity">
              <QuantityText value={movement.quantityDelta} signed />
            </DrawerField>
            <DrawerField label="SKU">
              <span className="font-mono text-mono-sm">
                {labels.product(movement.productId)?.sku ?? movement.productId}
              </span>
            </DrawerField>
            <DrawerField label="Bin">
              <span className="font-mono text-mono-sm">
                {labels.warehouseCode(movement.locationId)} · {labels.binCode(movement.locationId)}
              </span>
            </DrawerField>
            <DrawerField label="Counted quantity">
              <span className="font-mono text-mono-sm">{movement.countedQuantity ?? "—"}</span>
            </DrawerField>
            <DrawerField label="Reason">
              <span className="font-mono text-mono-sm">{movement.reasonCode ?? "—"}</span>
            </DrawerField>
            <DrawerField label="Note">{movement.note ?? "—"}</DrawerField>
            <DrawerField label="Document">
              <span className="font-mono text-mono-sm">{documentId ?? "—"}</span>
            </DrawerField>
            <DrawerField label="Created by">
              <span className="font-mono text-mono-sm">{movement.createdByUserId}</span>
            </DrawerField>
            {movement.reversesMovementId ? (
              <DrawerField label="Reversal">
                <button
                  type="button"
                  className="font-mono text-mono-sm text-light-primary hover:underline"
                  onClick={() => openMovement(movement.reversesMovementId ?? "")}
                >
                  Reverses movement {movement.reversesMovementId}
                </button>
              </DrawerField>
            ) : null}
            {movement.reversedByMovementId ? (
              <DrawerField label="Reversal">
                <button
                  type="button"
                  className="font-mono text-mono-sm text-light-primary hover:underline"
                  onClick={() => openMovement(movement.reversedByMovementId ?? "")}
                >
                  Reversed by movement {movement.reversedByMovementId}
                </button>
              </DrawerField>
            ) : null}
          </dl>
        ) : null}
        {canReverse ? (
          <button
            type="button"
            className="mt-4 w-fit rounded border border-light-outline-variant px-2.5 py-1 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            onClick={() => {
              setReverseNote("");
              setReverseError(null);
              setReversing(true);
            }}
          >
            Reverse
          </button>
        ) : null}
      </ReadDrawer>
      <ConfirmDialog
        open={reversing}
        title="Reverse adjustment"
        confirmLabel={reversePending ? "Reversing…" : "Reverse"}
        onCancel={() => {
          if (!reversePending) {
            setReversing(false);
          }
        }}
        onConfirm={confirmReverse}
        body={
          <div className="flex flex-col gap-3">
            <p>This posts an opposite movement; history is not edited.</p>
            <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface">
              Note
              <textarea
                aria-label="Reversal note"
                value={reverseNote}
                onChange={(event) => setReverseNote(event.target.value)}
                rows={3}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </label>
            {reverseError ? (
              <p role="alert" className="font-body text-body-md text-light-error">
                {reverseError}
              </p>
            ) : null}
          </div>
        }
      />
    </>
  );
}
