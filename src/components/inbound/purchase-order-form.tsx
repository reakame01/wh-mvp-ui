"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supplierLabel } from "@/components/inbound/purchase-order-list";
import { CatalogFilter } from "@/components/stock/catalog-filter";
import { createIdempotencyKey } from "@/lib/api/client";
import { errorText, listSuppliers } from "@/lib/api/master-data";
import {
  createPurchaseOrder,
  expectedAtFromDay,
  fetchSupplier,
  positiveDecimal,
} from "@/lib/api/inbound";
import { fetchProduct, searchProducts } from "@/lib/api/stock";
import { useSessionStore } from "@/stores/session-store";

type DraftLine = {
  key: string;
  productId: string;
  productLabel: string;
  quantity: string;
};

const FIELD_CLASS =
  "rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary";

export function PurchaseOrderForm() {
  const router = useRouter();
  const canWrite = useSessionStore((state) => state.permissions.includes("inbound:write"));
  const [supplierId, setSupplierId] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [expectedDay, setExpectedDay] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([emptyLine()]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canWrite || pending) {
      return;
    }
    const draft = lines.flatMap((line) => {
      const orderedQty = positiveDecimal(line.quantity);
      if (!line.productId || !orderedQty) {
        return [];
      }
      return [{ productId: line.productId, orderedQty }];
    });
    if (!supplierId || draft.length === 0) {
      setError("Choose a supplier and at least one product with a quantity greater than zero.");
      return;
    }
    if (new Set(draft.map((line) => line.productId)).size !== draft.length) {
      setError("Each product can appear only once.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const order = await createPurchaseOrder(
        {
          supplierId,
          expectedAt: expectedAtFromDay(expectedDay),
          lines: draft,
        },
        createIdempotencyKey(),
      );
      router.push(`/purchase-orders/${order.id}`);
    } catch (caught: unknown) {
      setError(errorText(caught));
      setPending(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex max-w-3xl flex-col gap-5">
      <div>
        <h1 className="font-headline text-headline-md text-light-on-surface">New purchase order</h1>
        <p className="mt-0.5 font-body text-body-md text-light-on-surface-variant">
          Creates a draft. Lines cannot be edited after the order is saved.
        </p>
      </div>
      {error ? (
        <p role="alert" className="font-body text-body-md text-light-error">
          {error}
        </p>
      ) : null}
      <div className="flex flex-col gap-1">
        <span className="font-label text-label-md text-light-on-surface">Supplier</span>
        <CatalogFilter
          ariaLabel="Supplier"
          placeholder="Choose a supplier"
          selectedLabel={supplierName}
          onSearch={async (query) =>
            (await listSuppliers({ page: 1, pageSize: 100, search: query || undefined })).data.map(
              (supplier) => ({ value: supplier.id, label: supplierLabel(supplier) }),
            )
          }
          onSelect={(value) => {
            setSupplierId(value);
            void fetchSupplier(value).then((supplier) => {
              setSupplierName(supplier ? supplierLabel(supplier) : value);
            });
          }}
          onClear={() => {
            setSupplierId("");
            setSupplierName("");
          }}
        />
      </div>
      <label className="flex w-48 flex-col gap-1 font-label text-label-md text-light-on-surface">
        Expected date
        <input
          type="date"
          aria-label="Expected date"
          value={expectedDay}
          onChange={(event) => setExpectedDay(event.target.value)}
          className={FIELD_CLASS}
        />
      </label>
      <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Product</th>
              <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Ordered quantity</th>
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
                      (await searchProducts(query)).map((product) => ({
                        value: product.id,
                        label: `${product.sku} · ${product.name}`,
                      }))
                    }
                    onSelect={(value) => {
                      void fetchProduct(value).then((product) => {
                        updateLine(line.key, {
                          productId: value,
                          productLabel: product ? `${product.sku} · ${product.name}` : value,
                        });
                      });
                    }}
                    onClear={() => updateLine(line.key, { productId: "", productLabel: "" })}
                  />
                </td>
                <td className="px-4 py-2 text-right">
                  <input
                    aria-label={`Ordered quantity on line ${index + 1}`}
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                    className={`w-32 text-right ${FIELD_CLASS}`}
                  />
                </td>
                <td className="px-4 py-2 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      setLines((current) => current.filter((item) => item.key !== line.key))
                    }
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
          <p className="font-body text-body-md text-light-on-surface-variant">
            A manager or admin can create a purchase order.
          </p>
        )}
      </div>
    </form>
  );
}

function emptyLine(): DraftLine {
  return { key: crypto.randomUUID(), productId: "", productLabel: "", quantity: "" };
}
