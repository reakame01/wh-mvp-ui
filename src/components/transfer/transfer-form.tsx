"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CatalogFilter } from "@/components/stock/catalog-filter";
import { warehouseLabel } from "@/components/transfer/transfer-list";
import { createIdempotencyKey } from "@/lib/api/client";
import { errorText, listWarehouses, type Warehouse } from "@/lib/api/master-data";
import { fetchLocation, fetchProduct, searchLocations, searchProducts } from "@/lib/api/stock";
import {
  NOTE_MAX,
  availableAtBin,
  classifyQuantity,
  createTransfer,
  fetchWarehouse,
  type TransferDraftLine,
} from "@/lib/api/transfer";
import { useSessionStore } from "@/stores/session-store";

type DraftLine = {
  key: string;
  productId: string;
  productLabel: string;
  productActive: boolean | null;
  fromLocationId: string;
  fromLocationLabel: string;
  fromLocationActive: boolean | null;
  toLocationId: string;
  toLocationLabel: string;
  toLocationActive: boolean | null;
  quantity: string;
};

const LINES_EMPTY = "lines must not be empty";
const QTY_DECIMAL = "quantity must be a decimal string";
const QTY_ZERO = "quantity must be greater than zero";
const SAME_BIN = "fromLocationId and toLocationId must be different";
const UNIQUE_LINE = "productId and fromLocationId must be unique on a transfer";
const NOTE_TOO_LONG = `note must be at most ${NOTE_MAX} characters`;
const WAREHOUSE_INACTIVE = "Cannot create a transfer for an inactive warehouse";
const PRODUCT_INACTIVE = "Cannot transfer an inactive product";
const LOCATION_INACTIVE = "Cannot transfer from or to an inactive bin";

const FIELD_CLASS =
  "rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary";

export function TransferForm() {
  const router = useRouter();
  const canWrite = useSessionStore((state) => state.permissions.includes("transfer:write"));
  const [fromWarehouseId, setFromWarehouseId] = useState("");
  const [fromWarehouseName, setFromWarehouseName] = useState("");
  const [fromWarehouseActive, setFromWarehouseActive] = useState<boolean | null>(null);
  const [toWarehouseId, setToWarehouseId] = useState("");
  const [toWarehouseName, setToWarehouseName] = useState("");
  const [toWarehouseActive, setToWarehouseActive] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([emptyLine()]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  };

  const clearFromBins = () => {
    setLines((current) =>
      current.map((line) => ({
        ...line,
        fromLocationId: "",
        fromLocationLabel: "",
        fromLocationActive: null,
      })),
    );
  };

  const clearToBins = () => {
    setLines((current) =>
      current.map((line) => ({
        ...line,
        toLocationId: "",
        toLocationLabel: "",
        toLocationActive: null,
      })),
    );
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canWrite || pending) {
      return;
    }
    if (!fromWarehouseId) {
      setError("fromWarehouseId must not be blank");
      return;
    }
    if (!toWarehouseId) {
      setError("toWarehouseId must not be blank");
      return;
    }
    if (fromWarehouseActive === false || toWarehouseActive === false) {
      setError(WAREHOUSE_INACTIVE);
      return;
    }
    if (note.trim().length > NOTE_MAX) {
      setError(NOTE_TOO_LONG);
      return;
    }
    const draft: TransferDraftLine[] = [];
    for (const line of lines) {
      if (isBlankLine(line)) {
        continue;
      }
      if (!line.productId) {
        setError("productId must not be blank");
        return;
      }
      if (!line.fromLocationId) {
        setError("fromLocationId must not be blank");
        return;
      }
      if (!line.toLocationId) {
        setError("toLocationId must not be blank");
        return;
      }
      const quantity = classifyQuantity(line.quantity);
      if (quantity.kind === "blank" || quantity.kind === "decimal") {
        setError(QTY_DECIMAL);
        return;
      }
      if (quantity.kind === "zero") {
        setError(QTY_ZERO);
        return;
      }
      if (line.fromLocationId === line.toLocationId) {
        setError(SAME_BIN);
        return;
      }
      if (line.productActive === false) {
        setError(PRODUCT_INACTIVE);
        return;
      }
      if (line.fromLocationActive === false || line.toLocationActive === false) {
        setError(LOCATION_INACTIVE);
        return;
      }
      draft.push({
        productId: line.productId,
        fromLocationId: line.fromLocationId,
        toLocationId: line.toLocationId,
        quantity: quantity.quantity,
      });
    }
    if (draft.length === 0) {
      setError(LINES_EMPTY);
      return;
    }
    const keys = draft.map((line) => `${line.productId}\0${line.fromLocationId}`);
    if (new Set(keys).size !== keys.length) {
      setError(UNIQUE_LINE);
      return;
    }
    const trimmedNote = note.trim();
    setPending(true);
    setError(null);
    try {
      const transfer = await createTransfer(
        {
          fromWarehouseId,
          toWarehouseId,
          ...(trimmedNote ? { note: trimmedNote } : {}),
          lines: draft,
        },
        createIdempotencyKey(),
      );
      router.push(`/transfers/${transfer.id}`);
    } catch (caught: unknown) {
      setError(errorText(caught));
      setPending(false);
    }
  };

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="flex max-w-5xl flex-col gap-5">
      <div>
        <h1 className="font-headline text-headline-md text-light-on-surface">New transfer</h1>
        <p className="mt-0.5 font-body text-body-md text-light-on-surface-variant">
          Creates a draft. The source and destination warehouse may be the same. Available stock is the quantity at the source bin.
        </p>
      </div>
      {error ? (
        <p role="alert" className="font-body text-body-md text-light-error">
          {error}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface">From warehouse</span>
          <CatalogFilter
            ariaLabel="From warehouse"
            placeholder="Choose a warehouse"
            selectedLabel={fromWarehouseName}
            onSearch={(query) => activeWarehouses(query)}
            onSelect={(value) => {
              setFromWarehouseId(value);
              clearFromBins();
              void fetchWarehouse(value).then((warehouse) =>
                applyWarehouse(warehouse, value, setFromWarehouseName, setFromWarehouseActive),
              );
            }}
            onClear={() => {
              setFromWarehouseId("");
              setFromWarehouseName("");
              setFromWarehouseActive(null);
              clearFromBins();
            }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface">To warehouse</span>
          <CatalogFilter
            ariaLabel="To warehouse"
            placeholder="Choose a warehouse"
            selectedLabel={toWarehouseName}
            onSearch={(query) => activeWarehouses(query)}
            onSelect={(value) => {
              setToWarehouseId(value);
              clearToBins();
              void fetchWarehouse(value).then((warehouse) =>
                applyWarehouse(warehouse, value, setToWarehouseName, setToWarehouseActive),
              );
            }}
            onClear={() => {
              setToWarehouseId("");
              setToWarehouseName("");
              setToWarehouseActive(null);
              clearToBins();
            }}
          />
        </div>
      </div>
      <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface">
        Note
        <input
          aria-label="Note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className={FIELD_CLASS}
        />
      </label>
      <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Product</th>
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">From bin</th>
              <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Available</th>
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">To bin</th>
              <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Quantity</th>
              <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Actions</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => (
              <tr key={line.key} className="border-t border-light-outline-variant">
                <td className="px-4 py-2">
                  <CatalogFilter
                    ariaLabel={`Product on line ${index + 1}`}
                    placeholder="Choose a product"
                    selectedLabel={line.productLabel}
                    onSearch={async (query) =>
                      (await searchProducts(query))
                        .filter((product) => product.isActive)
                        .map((product) => ({
                          value: product.id,
                          label: `${product.sku} · ${product.name}`,
                        }))
                    }
                    onSelect={(value) => {
                      void fetchProduct(value).then((product) => {
                        updateLine(line.key, {
                          productId: value,
                          productLabel: product ? `${product.sku} · ${product.name}` : value,
                          productActive: product ? product.isActive : null,
                        });
                      });
                    }}
                    onClear={() => updateLine(line.key, { productId: "", productLabel: "", productActive: null })}
                  />
                </td>
                <td className="px-4 py-2">
                  <CatalogFilter
                    ariaLabel={`Source bin on line ${index + 1}`}
                    placeholder="Choose a bin"
                    selectedLabel={line.fromLocationLabel}
                    onSearch={(query) => binOptions(query, fromWarehouseId)}
                    onSelect={(value) => {
                      void fetchLocation(value).then((location) => {
                        updateLine(line.key, {
                          fromLocationId: value,
                          fromLocationLabel: location ? `${location.code} · ${location.name}` : value,
                          fromLocationActive: location ? location.isActive : null,
                        });
                      });
                    }}
                    onClear={() =>
                      updateLine(line.key, { fromLocationId: "", fromLocationLabel: "", fromLocationActive: null })
                    }
                  />
                </td>
                <td className="px-4 py-2 text-right font-mono text-mono-sm">
                  <AvailableAtBin
                    key={`${line.productId}:${line.fromLocationId}`}
                    productId={line.productId}
                    locationId={line.fromLocationId}
                  />
                </td>
                <td className="px-4 py-2">
                  <CatalogFilter
                    ariaLabel={`Destination bin on line ${index + 1}`}
                    placeholder="Choose a bin"
                    selectedLabel={line.toLocationLabel}
                    onSearch={(query) => binOptions(query, toWarehouseId)}
                    onSelect={(value) => {
                      void fetchLocation(value).then((location) => {
                        updateLine(line.key, {
                          toLocationId: value,
                          toLocationLabel: location ? `${location.code} · ${location.name}` : value,
                          toLocationActive: location ? location.isActive : null,
                        });
                      });
                    }}
                    onClear={() =>
                      updateLine(line.key, { toLocationId: "", toLocationLabel: "", toLocationActive: null })
                    }
                  />
                </td>
                <td className="px-4 py-2 text-right">
                  <input
                    aria-label={`Quantity on line ${index + 1}`}
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                    className={`w-32 text-right ${FIELD_CLASS}`}
                  />
                </td>
                <td className="px-4 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}
                    className="rounded px-2 py-1 font-label text-label-md text-light-error hover:bg-light-error-container"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setLines((current) => [...current, emptyLine()])}
          className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
        >
          Add line
        </button>
        {canWrite ? (
          <button
            type="submit"
            disabled={pending}
            className="rounded bg-light-primary px-4 py-2 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
          >
            {pending ? "Saving…" : "Create draft"}
          </button>
        ) : (
          <p className="font-body text-body-md text-light-on-surface-variant">A manager or admin can create a transfer.</p>
        )}
      </div>
    </form>
  );
}

function AvailableAtBin({ productId, locationId }: { productId: string; locationId: string }) {
  const [text, setText] = useState("—");
  useEffect(() => {
    if (!productId || !locationId) {
      return;
    }
    let cancelled = false;
    void availableAtBin(productId, locationId)
      .then((available) => {
        if (!cancelled) {
          setText(available);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setText(errorText(caught));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [productId, locationId]);
  if (!productId || !locationId) {
    return "—";
  }
  return text;
}

function applyWarehouse(
  warehouse: Warehouse | null,
  id: string,
  setName: (value: string) => void,
  setActive: (value: boolean | null) => void,
) {
  setName(warehouse ? warehouseLabel(warehouse, id) : id);
  setActive(warehouse ? warehouse.isActive : null);
}

function isBlankLine(line: DraftLine): boolean {
  return !line.productId && !line.fromLocationId && !line.toLocationId && !line.quantity.trim();
}

function emptyLine(): DraftLine {
  return {
    key: crypto.randomUUID(),
    productId: "",
    productLabel: "",
    productActive: null,
    fromLocationId: "",
    fromLocationLabel: "",
    fromLocationActive: null,
    toLocationId: "",
    toLocationLabel: "",
    toLocationActive: null,
    quantity: "",
  };
}

async function activeWarehouses(query: string): Promise<{ value: string; label: string }[]> {
  const page = await listWarehouses({ page: 1, pageSize: 100, search: query || undefined, isActive: true });
  return page.data
    .filter((warehouse) => warehouse.isActive)
    .map((warehouse) => ({
      value: warehouse.id,
      label: warehouseLabel(warehouse, warehouse.id),
    }));
}

async function binOptions(query: string, warehouseId: string): Promise<{ value: string; label: string }[]> {
  if (!warehouseId) {
    return [];
  }
  const rows = await searchLocations(query, warehouseId);
  return rows
    .filter((location) => location.isActive && location.warehouseId === warehouseId)
    .map((location) => ({
      value: location.id,
      label: `${location.code} · ${location.name}`,
    }));
}
