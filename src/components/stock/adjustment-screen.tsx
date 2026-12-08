"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ListLayout, usePagedResource, type SortOption } from "@/components/list/list-layout";
import { CatalogFilter } from "@/components/stock/catalog-filter";
import { QuantityText } from "@/components/stock/read-drawer";
import { useCatalogLabels, useStockWarehouse } from "@/components/stock/use-catalog-labels";
import { showToast } from "@/components/ui/toast";
import { ApiError, createIdempotencyKey } from "@/lib/api/client";
import { errorText, formatTimestamp, type Location, type Product } from "@/lib/api/master-data";
import {
  decimalToScaled,
  fetchLocation,
  fetchProduct,
  formatSignedDelta,
  getStockBalance,
  listStockMovements,
  postAdjustment,
  REASON_CODES,
  searchLocations,
  searchProducts,
  STOCK_PAGE_SIZE,
  type PostAdjustmentInput,
  type ReasonCode,
  type StockBalance,
} from "@/lib/api/stock";
import { useSessionStore } from "@/stores/session-store";

const FIELD_CLASS =
  "rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary";
const NOTE_MAX = 500;
const SCALE = BigInt(10000);
const RECENT_SORT: SortOption[] = [
  { value: "default", label: "Sort: Created (Newest)" },
  { value: "createdAt:asc", label: "Sort: Created (Oldest)" },
  { value: "quantityDelta:desc", label: "Sort: Quantity (High)" },
  { value: "quantityDelta:asc", label: "Sort: Quantity (Low)" },
];

type Mode = "delta" | "count";
type BalanceState = "idle" | "loading" | "ready" | "error";

export function AdjustmentScreen() {
  const router = useRouter();
  const canWrite = useSessionStore((state) => state.permissions.includes("stock:write"));
  const { search, scopedWarehouse } = useStockWarehouse();
  const [balanceToken, setBalanceToken] = useState(0);
  const [recentPage, setRecentPage] = useState(1);
  const [recentSort, setRecentSort] = useState("default");
  const [seenWarehouse, setSeenWarehouse] = useState(scopedWarehouse ?? "");
  if (seenWarehouse !== (scopedWarehouse ?? "")) {
    setSeenWarehouse(scopedWarehouse ?? "");
    setRecentPage(1);
  }
  const recent = usePagedResource(
    {
      page: recentPage,
      pageSize: STOCK_PAGE_SIZE,
      sort: recentSort,
      type: "ADJUSTMENT",
      warehouseId: scopedWarehouse,
    },
    listStockMovements,
    String(balanceToken),
  );
  const productId = search.param("productId");
  const locationId = search.param("locationId");
  const [product, setProduct] = useState<Product | null>(null);
  const [productMissing, setProductMissing] = useState(false);
  const [location, setLocation] = useState<Location | null>(null);
  const [locationMissing, setLocationMissing] = useState(false);
  const [balance, setBalance] = useState<StockBalance | null>(null);
  const [balanceState, setBalanceState] = useState<BalanceState>("idle");
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("delta");
  const [quantity, setQuantity] = useState("");
  const [reasonCode, setReasonCode] = useState<ReasonCode>("DAMAGED");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pair = `${productId}\n${locationId}`;
  const [loadedPair, setLoadedPair] = useState("");
  if (loadedPair !== pair) {
    setLoadedPair(pair);
    setBalance(null);
    setBalanceError(null);
    setBalanceState(productId && locationId ? "loading" : "idle");
  }

  const [seenProductId, setSeenProductId] = useState(productId);
  if (seenProductId !== productId) {
    setSeenProductId(productId);
    setProduct(null);
    setProductMissing(false);
  }
  const [seenLocationId, setSeenLocationId] = useState(locationId);
  if (seenLocationId !== locationId) {
    setSeenLocationId(locationId);
    setLocation(null);
    setLocationMissing(false);
  }

  useEffect(() => {
    if (!productId) {
      return;
    }
    let cancelled = false;
    void fetchProduct(productId).then((row) => {
      if (cancelled) {
        return;
      }
      setProduct(row);
      setProductMissing(row === null);
    });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  useEffect(() => {
    if (!locationId) {
      return;
    }
    let cancelled = false;
    void fetchLocation(locationId).then((row) => {
      if (cancelled) {
        return;
      }
      setLocation(row);
      setLocationMissing(row === null);
    });
    return () => {
      cancelled = true;
    };
  }, [locationId]);

  useEffect(() => {
    if (!productId || !locationId) {
      return;
    }
    let cancelled = false;
    void getStockBalance(productId, locationId)
      .then((row) => {
        if (cancelled) {
          return;
        }
        setBalance(row);
        setBalanceState("ready");
        setBalanceError(null);
      })
      .catch((caught: unknown) => {
        if (cancelled) {
          return;
        }
        if (
          caught instanceof ApiError &&
          caught.status === 404 &&
          caught.code === "STOCK_BALANCE_NOT_FOUND"
        ) {
          setBalance({
            productId,
            locationId,
            onHand: "0.0000",
            reserved: "0.0000",
            available: "0.0000",
            updatedAt: "",
          });
          setBalanceState("ready");
          setBalanceError(null);
          return;
        }
        setBalance(null);
        setBalanceState("error");
        setBalanceError(errorText(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [balanceToken, locationId, productId]);

  const productLabel = !productId
    ? ""
    : product
      ? `${product.sku} · ${product.name}`
      : productMissing
        ? productId
        : "";
  const locationLabel = !locationId
    ? ""
    : location
      ? `${location.code} · ${location.name}`
      : locationMissing
        ? locationId
        : "";
  const preview =
    mode === "count" && balance ? countPreview(balance.onHand, quantity) : null;

  const chooseMode = (next: Mode) => {
    setMode(next);
    setQuantity("");
    setError(null);
  };

  const setParam = (key: "productId" | "locationId", value: string) => {
    search.update((params) => {
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (pending || !canWrite) {
      return;
    }
    if (!productId) {
      setError("productId must not be blank");
      return;
    }
    if (!locationId) {
      setError("locationId must not be blank");
      return;
    }
    if (balanceState !== "ready" || !balance) {
      return;
    }
    const normalized = normalizeQuantity(quantity);
    const problem = quantityProblem(normalized, mode);
    if (problem) {
      setError(problem);
      return;
    }
    const trimmedNote = note.trim();
    if (trimmedNote.length > NOTE_MAX) {
      setError(`note must be at most ${NOTE_MAX} characters`);
      return;
    }
    if (reasonCode === "OTHER" && !trimmedNote) {
      setError("note is required when reasonCode is OTHER");
      return;
    }
    const delta =
      mode === "delta" ? decimalToScaled(normalized) : countDelta(balance.onHand, normalized);
    if (mode === "count" && delta === BigInt(0)) {
      setError("Counted quantity matches on-hand; nothing to adjust");
      return;
    }
    if (delta !== null && delta > BigInt(0) && product && !product.isActive) {
      setError("Cannot adjust stock for an inactive product");
      return;
    }
    if (delta !== null && delta > BigInt(0) && location && !location.isActive) {
      setError("Cannot adjust stock for an inactive location");
      return;
    }
    if (delta !== null && belowReserved(balance.onHand, balance.reserved, delta)) {
      setError("Adjustment would leave on-hand below reserved");
      return;
    }
    const input: PostAdjustmentInput =
      mode === "delta"
        ? {
            productId,
            locationId,
            reasonCode,
            quantityDelta: normalized,
            ...(trimmedNote ? { note: trimmedNote } : {}),
          }
        : {
            productId,
            locationId,
            reasonCode,
            countedQuantity: normalized,
            ...(trimmedNote ? { note: trimmedNote } : {}),
          };
    setPending(true);
    setError(null);
    void postAdjustment(input, createIdempotencyKey())
      .then((movement) => {
        showToast(
          `Posted adjustment ${movement.id} (${formatSignedDelta(movement.quantityDelta)})`,
        );
        setQuantity("");
        setBalanceToken((value) => value + 1);
      })
      .catch((caught: unknown) => {
        setError(errorText(caught));
      })
      .finally(() => {
        setPending(false);
      });
  };

  const labels = useCatalogLabels(
    recent.rows.map((row) => row.productId),
    recent.rows.map((row) => row.locationId),
  );

  return (
    <div className="flex flex-col gap-8">
    <form onSubmit={onSubmit} className="flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="font-headline text-headline-md text-light-on-surface">Adjustments</h1>
        <p className="mt-0.5 font-body text-body-md text-light-on-surface-variant">
          Post a quantity change or a counted quantity. History stays append-only.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">Product</span>
          <CatalogFilter
            ariaLabel="Product"
            placeholder="Choose a product"
            selectedLabel={productLabel}
            onSearch={async (query) =>
              (await searchProducts(query)).map((row) => ({
                value: row.id,
                label: `${row.sku} · ${row.name}`,
              }))
            }
            onSelect={(value) => setParam("productId", value)}
            onClear={() => setParam("productId", "")}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">Bin</span>
          <CatalogFilter
            ariaLabel="Bin"
            placeholder="Choose a bin"
            selectedLabel={locationLabel}
            onSearch={async (query) =>
              (await searchLocations(query, scopedWarehouse)).map((row) => ({
                value: row.id,
                label: `${row.code} · ${row.name}`,
              }))
            }
            onSelect={(value) => setParam("locationId", value)}
            onClear={() => setParam("locationId", "")}
          />
        </label>
      </div>

      <dl className="grid grid-cols-3 gap-4 rounded border border-light-outline-variant bg-light-surface-container-low p-4">
        <QuantityField label="On hand" value={balance?.onHand} pending={balanceState === "loading"} />
        <QuantityField label="Reserved" value={balance?.reserved} pending={balanceState === "loading"} />
        <QuantityField label="Available" value={balance?.available} pending={balanceState === "loading"} />
      </dl>
      {balanceState === "idle" ? (
        <p className="font-body text-body-md text-light-on-surface-variant">
          Choose a product and a bin to see on hand, reserved, and available.
        </p>
      ) : null}
      {balanceError ? (
        <p role="alert" className="font-body text-body-md text-light-error">
          {balanceError}
        </p>
      ) : null}

      <div className="flex flex-col gap-3">
        <div className="flex w-fit rounded border border-light-outline-variant">
          <ModeButton pressed={mode === "delta"} onClick={() => chooseMode("delta")}>
            Change by quantity
          </ModeButton>
          <ModeButton pressed={mode === "count"} onClick={() => chooseMode("count")}>
            Set counted quantity
          </ModeButton>
        </div>
        <label className="flex max-w-xs flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {mode === "delta" ? "Quantity change" : "Counted quantity"}
          </span>
          <input
            aria-label={mode === "delta" ? "Quantity change" : "Counted quantity"}
            inputMode="decimal"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            className={FIELD_CLASS}
          />
        </label>
        {preview ? <p className="font-mono text-mono-sm text-light-on-surface">{preview}</p> : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">Reason</span>
          <select
            aria-label="Reason code"
            value={reasonCode}
            onChange={(event) => setReasonCode(event.target.value as ReasonCode)}
            className={FIELD_CLASS}
          >
            {REASON_CODES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Note{reasonCode === "OTHER" ? " (required)" : ""}
          </span>
          <textarea
            aria-label="Note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            className={FIELD_CLASS}
          />
        </label>
      </div>

      {error ? (
        <p role="alert" className="font-body text-body-md text-light-error">
          {error}
        </p>
      ) : null}
      {canWrite ? (
        <button
          type="submit"
          disabled={pending || balanceState !== "ready"}
          className="w-fit rounded bg-light-primary px-3.5 py-1.5 font-label text-label-md text-light-on-primary hover:opacity-90 disabled:opacity-50"
        >
          {pending ? "Posting…" : "Post adjustment"}
        </button>
      ) : null}
    </form>
    <ListLayout
      title="Recent adjustments"
      subtitle="Adjustment movements for the selected warehouse."
      embedded
      showSearch={false}
      showStatus={false}
      emptyLabel="No adjustments yet."
      sortOptions={RECENT_SORT}
      query={{ search: "", status: "ALL", sort: recentSort, page: recentPage }}
      onQueryChange={(next) => {
        setRecentSort(next.sort);
        setRecentPage(next.page);
      }}
      onClear={() => {
        setRecentSort("default");
        setRecentPage(1);
      }}
      columns={[
        { key: "created", header: "When", render: (row) => formatTimestamp(row.createdAt) },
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
      ]}
      rows={recent.rows}
      rowKey={(row) => row.id}
      meta={recent.meta}
      loadState={recent.loadState}
      errorMessage={recent.errorMessage}
      onRowClick={(row) => {
        router.push(`/stock/movements?movementId=${encodeURIComponent(row.id)}`);
      }}
    />
    </div>
  );
}

function QuantityField({
  label,
  value,
  pending,
}: {
  label: string;
  value: string | undefined;
  pending: boolean;
}) {
  return (
    <div>
      <dt className="font-label text-label-md text-light-on-surface-variant">{label}</dt>
      <dd className="mt-1">
        {pending ? (
          <span className="font-body text-body-md text-light-on-surface-variant">Loading…</span>
        ) : value ? (
          <QuantityText value={value} />
        ) : (
          <span className="font-mono text-mono-sm text-light-on-surface-variant">—</span>
        )}
      </dd>
    </div>
  );
}

function ModeButton({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`px-3 py-1.5 font-label text-label-md ${
        pressed
          ? "bg-light-primary text-light-on-primary"
          : "text-light-on-surface hover:bg-light-surface-container"
      }`}
    >
      {children}
    </button>
  );
}

function normalizeQuantity(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.startsWith("+") ? trimmed.slice(1).trim() : trimmed;
}

function quantityProblem(value: string, mode: Mode): string | null {
  if (!/^-?\d+(\.\d+)?$/.test(value)) {
    return "quantity must be a decimal string";
  }
  const fraction = value.split(".")[1] ?? "";
  if (fraction.length > 4) {
    return "quantity supports at most 4 decimal places";
  }
  const scaled = decimalToScaled(value);
  if (scaled === null) {
    return "quantity must be a decimal string";
  }
  if (mode === "delta" && scaled === BigInt(0)) {
    return "quantityDelta must not be zero";
  }
  if (mode === "count" && scaled < BigInt(0)) {
    return "countedQuantity must not be negative";
  }
  return null;
}

function countDelta(onHand: string, counted: string): bigint | null {
  const hand = decimalToScaled(onHand);
  const next = decimalToScaled(counted);
  if (hand === null || next === null) {
    return null;
  }
  return next - hand;
}

function countPreview(onHand: string, counted: string): string | null {
  const normalized = normalizeQuantity(counted);
  const delta = countDelta(onHand, normalized);
  if (delta === null) {
    return null;
  }
  return `System ${onHand} → Counted ${normalized} (${formatSignedDelta(formatScaled(delta))})`;
}

function belowReserved(onHand: string, reserved: string, delta: bigint): boolean {
  const hand = decimalToScaled(onHand);
  const held = decimalToScaled(reserved);
  if (hand === null || held === null) {
    return false;
  }
  return hand + delta < held;
}

function formatScaled(scaled: bigint): string {
  const negative = scaled < BigInt(0);
  const absolute = negative ? -scaled : scaled;
  const whole = absolute / SCALE;
  const fraction = (absolute % SCALE).toString().padStart(4, "0");
  const body = `${whole.toString()}.${fraction}`;
  return negative ? `-${body}` : body;
}
