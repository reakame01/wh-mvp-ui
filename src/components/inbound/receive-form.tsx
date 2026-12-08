"use client";

import { useState } from "react";
import Link from "next/link";
import { useLabels } from "@/components/inbound/purchase-order-list";
import { CatalogFilter } from "@/components/stock/catalog-filter";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { createIdempotencyKey } from "@/lib/api/client";
import { errorText } from "@/lib/api/master-data";
import {
  createGoodsReceipt,
  positiveDecimal,
  remainingQuantity,
  type GoodsReceipt,
  type PurchaseOrder,
} from "@/lib/api/inbound";
import { decimalToScaled, fetchLocation, fetchProduct, searchLocations } from "@/lib/api/stock";
import { ALL_WAREHOUSES, useSessionStore } from "@/stores/session-store";

type Draft = { quantity: string; locationId: string; locationLabel: string };

const FIELD_CLASS =
  "w-32 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-right font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary";

export function ReceiveForm({
  order,
  onPosted,
  onClose,
}: {
  order: PurchaseOrder;
  onPosted: (receipt: GoodsReceipt) => void;
  onClose: () => void;
}) {
  const warehouseId = useSessionStore((state) => state.warehouseId);
  const scopedWarehouse = warehouseId === ALL_WAREHOUSES ? undefined : warehouseId;
  const openLines = order.lines.filter((line) => isOpen(line.orderedQty, line.receivedQty));
  const products = useLabels(
    openLines.map((line) => line.productId),
    fetchProduct,
  );
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posted, setPosted] = useState<GoodsReceipt | null>(null);

  const patch = (lineId: string, next: Partial<Draft>) => {
    setDrafts((current) => {
      const currentDraft = current[lineId] ?? { quantity: "", locationId: "", locationLabel: "" };
      return { ...current, [lineId]: { ...currentDraft, ...next } };
    });
  };

  const post = async () => {
    if (pending) {
      return;
    }
    const chosen = openLines.flatMap((line) => {
      const draft = drafts[line.id];
      const quantity = draft?.quantity.trim() ?? "";
      if (!quantity) {
        return [];
      }
      return [{ line, quantity, locationId: draft?.locationId ?? "" }];
    });
    if (chosen.length === 0) {
      setError("Enter a quantity on at least one line.");
      setConfirming(false);
      return;
    }
    if (chosen.some((line) => !positiveDecimal(line.quantity))) {
      setError("Quantity must be greater than zero.");
      setConfirming(false);
      return;
    }
    if (chosen.some((line) => !line.locationId)) {
      setError("Choose a bin for every quantity you enter.");
      setConfirming(false);
      return;
    }
    if (
      chosen.some((line) =>
        exceedsRemaining(line.quantity, line.line.orderedQty, line.line.receivedQty),
      )
    ) {
      setError("Quantity received exceeds the remaining quantity on the purchase order line");
      setConfirming(false);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const receipt = await createGoodsReceipt(
        {
          purchaseOrderId: order.id,
          lines: chosen.map((line) => ({
            purchaseOrderLineId: line.line.id,
            locationId: line.locationId,
            quantityReceived: positiveDecimal(line.quantity) ?? line.quantity,
          })),
        },
        createIdempotencyKey(),
      );
      setPosted(receipt);
      setConfirming(false);
      onPosted(receipt);
    } catch (caught: unknown) {
      setError(errorText(caught));
      setConfirming(false);
    } finally {
      setPending(false);
    }
  };

  if (posted) {
    return (
      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
        <p className="font-body text-body-md text-light-on-surface">
          Posted goods receipt <span className="font-mono text-mono-sm">{posted.number}</span>.
        </p>
        <ul className="mt-2 flex flex-col gap-1">
          {posted.lines.map((line) => (
            <li key={line.id}>
              <Link
                href={`/stock/movements?productId=${encodeURIComponent(line.productId)}&locationId=${encodeURIComponent(line.locationId)}`}
                className="font-label text-label-md text-light-primary hover:underline"
              >
                View receipt movement
              </Link>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onClose}
          className="mt-3 rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-md text-light-on-surface"
        >
          Close
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setConfirming(true);
      }}
      className="flex flex-col gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4"
    >
      <h2 className="font-title text-title-md text-light-on-surface">Receive goods</h2>
      {error ? (
        <p role="alert" className="font-body text-body-md text-light-error">
          {error}
        </p>
      ) : null}
      {openLines.length === 0 ? (
        <p className="font-body text-body-md text-light-on-surface-variant">Nothing left to receive.</p>
      ) : (
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-light-outline-variant">
              <th className="px-2 py-2 font-label text-label-sm text-light-on-surface-variant uppercase">Product</th>
              <th className="px-2 py-2 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Remaining</th>
              <th className="px-2 py-2 text-right font-label text-label-sm text-light-on-surface-variant uppercase">This receipt</th>
              <th className="px-2 py-2 font-label text-label-sm text-light-on-surface-variant uppercase">Bin</th>
            </tr>
          </thead>
          <tbody>
            {openLines.map((line) => {
              const product = products.get(line.productId);
              const draft = drafts[line.id];
              return (
                <tr key={line.id} className="border-t border-light-outline-variant">
                  <td className="px-2 py-2 font-mono text-mono-sm">
                    {product ? `${product.sku} · ${product.name}` : line.productId}
                  </td>
                  <td className="px-2 py-2 text-right font-mono text-mono-sm">
                    {remainingQuantity(line.orderedQty, line.receivedQty)}
                  </td>
                  <td className="px-2 py-2 text-right">
                    <input
                      aria-label={`Quantity received for ${product?.sku ?? line.productId}`}
                      inputMode="decimal"
                      value={draft?.quantity ?? ""}
                      onChange={(event) => patch(line.id, { quantity: event.target.value })}
                      className={FIELD_CLASS}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <CatalogFilter
                      ariaLabel={`Bin for ${product?.sku ?? line.productId}`}
                      placeholder="Choose a bin"
                      selectedLabel={draft?.locationLabel ?? ""}
                      onSearch={async (query) =>
                        (await searchLocations(query, scopedWarehouse)).map((location) => ({
                          value: location.id,
                          label: `${location.code} · ${location.name}`,
                        }))
                      }
                      onSelect={(value) => {
                        void fetchLocation(value).then((location) => {
                          patch(line.id, {
                            locationId: value,
                            locationLabel: location ? `${location.code} · ${location.name}` : value,
                          });
                        });
                      }}
                      onClear={() => patch(line.id, { locationId: "", locationLabel: "" })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending || openLines.length === 0}
          className="rounded bg-light-primary px-4 py-2 font-label text-label-lg text-light-on-primary disabled:opacity-60"
        >
          {pending ? "Posting…" : "Post receipt"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-md text-light-on-surface"
        >
          Close
        </button>
      </div>
      <ConfirmDialog
        open={confirming}
        title="Post goods receipt"
        body="This receives the quantities you entered into the chosen bins."
        confirmLabel={pending ? "Posting…" : "Post receipt"}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void post()}
      />
    </form>
  );
}

function exceedsRemaining(quantity: string, orderedQty: string, receivedQty: string): boolean {
  const requested = decimalToScaled(positiveDecimal(quantity) ?? "");
  const remaining = decimalToScaled(remainingQuantity(orderedQty, receivedQty) ?? "");
  if (requested === null || remaining === null) {
    return false;
  }
  return requested > remaining;
}

function isOpen(orderedQty: string, receivedQty: string): boolean {
  const remaining = remainingQuantity(orderedQty, receivedQty);
  if (!remaining) {
    return false;
  }
  const scaled = decimalToScaled(remaining);
  return scaled !== null && scaled > BigInt(0);
}
