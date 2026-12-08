"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CatalogFilter } from "@/components/stock/catalog-filter";
import { createIdempotencyKey } from "@/lib/api/client";
import { errorText, listCustomers, listWarehouses, type Contact, type Warehouse } from "@/lib/api/master-data";
import {
  availableInWarehouse,
  classifyOrderedQty,
  createSalesOrder,
  fetchCustomer,
  fetchWarehouse,
  requestedShipAtFromDay,
} from "@/lib/api/outbound";
import { fetchProduct, searchProducts } from "@/lib/api/stock";
import { useSessionStore } from "@/stores/session-store";
import { contactLabel, warehouseLabel } from "@/components/outbound/sales-order-list";

type DraftLine = {
  key: string;
  productId: string;
  productLabel: string;
  productActive: boolean | null;
  quantity: string;
};

const EMPTY_FORM = "Choose a customer, a warehouse, and at least one product with a quantity greater than zero.";
const UNIQUE_PRODUCT = "productId must be unique on a sales order";
const QTY_ZERO = "orderedQty must be greater than zero";
const QTY_DECIMAL = "orderedQty must be a decimal string";
const CUSTOMER_INACTIVE = "Cannot create a sales order for an inactive customer";
const WAREHOUSE_INACTIVE = "Cannot create a sales order for an inactive warehouse";
const PRODUCT_INACTIVE = "Cannot order an inactive product";

const FIELD_CLASS =
  "rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary";

export function SalesOrderForm() {
  const router = useRouter();
  const canWrite = useSessionStore((state) => state.permissions.includes("outbound:write"));
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerActive, setCustomerActive] = useState<boolean | null>(null);
  const [warehouseId, setWarehouseId] = useState("");
  const [warehouseName, setWarehouseName] = useState("");
  const [warehouseActive, setWarehouseActive] = useState<boolean | null>(null);
  const [shipDay, setShipDay] = useState("");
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
    if (!customerId || !warehouseId) {
      setError(EMPTY_FORM);
      return;
    }
    if (customerActive === false) {
      setError(CUSTOMER_INACTIVE);
      return;
    }
    if (warehouseActive === false) {
      setError(WAREHOUSE_INACTIVE);
      return;
    }
    const draft: { productId: string; orderedQty: string }[] = [];
    for (const line of lines) {
      const quantity = classifyOrderedQty(line.quantity);
      if (!line.productId && quantity.kind === "blank") {
        continue;
      }
      if (!line.productId) {
        setError(EMPTY_FORM);
        return;
      }
      if (quantity.kind === "blank") {
        continue;
      }
      if (quantity.kind === "decimal") {
        setError(QTY_DECIMAL);
        return;
      }
      if (quantity.kind === "zero") {
        setError(QTY_ZERO);
        return;
      }
      if (line.productActive === false) {
        setError(PRODUCT_INACTIVE);
        return;
      }
      draft.push({ productId: line.productId, orderedQty: quantity.orderedQty });
    }
    if (draft.length === 0) {
      setError(EMPTY_FORM);
      return;
    }
    if (new Set(draft.map((line) => line.productId)).size !== draft.length) {
      setError(UNIQUE_PRODUCT);
      return;
    }
    const requestedShipAt = requestedShipAtFromDay(shipDay);
    setPending(true);
    setError(null);
    try {
      const order = await createSalesOrder(
        {
          customerId,
          warehouseId,
          ...(requestedShipAt ? { requestedShipAt } : {}),
          lines: draft,
        },
        createIdempotencyKey(),
      );
      router.push(`/sales-orders/${order.id}`);
    } catch (caught: unknown) {
      setError(errorText(caught));
      setPending(false);
    }
  };

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="flex max-w-4xl flex-col gap-5">
      <div>
        <h1 className="font-headline text-headline-md text-light-on-surface">New sales order</h1>
        <p className="mt-0.5 font-body text-body-md text-light-on-surface-variant">
          Creates a draft. Available stock is shown for the warehouse you choose. Lines cannot be edited after the order is saved.
        </p>
      </div>
      {error ? (
        <p role="alert" className="font-body text-body-md text-light-error">
          {error}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface">Customer</span>
          <CatalogFilter
            ariaLabel="Customer"
            placeholder="Choose a customer"
            selectedLabel={customerName}
            onSearch={async (query) =>
              (await listCustomers({ page: 1, pageSize: 100, search: query || undefined })).data.map((customer) => ({
                value: customer.id,
                label: contactLabel(customer),
              }))
            }
            onSelect={(value) => {
              setCustomerId(value);
              void fetchCustomer(value).then((customer) => applyCustomer(customer, value, setCustomerName, setCustomerActive));
            }}
            onClear={() => {
              setCustomerId("");
              setCustomerName("");
              setCustomerActive(null);
            }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface">Warehouse</span>
          <CatalogFilter
            ariaLabel="Warehouse"
            placeholder="Choose a warehouse"
            selectedLabel={warehouseName}
            onSearch={async (query) =>
              (await listWarehouses({ page: 1, pageSize: 100, search: query || undefined })).data.map((warehouse) => ({
                value: warehouse.id,
                label: warehouseLabel(warehouse),
              }))
            }
            onSelect={(value) => {
              setWarehouseId(value);
              void fetchWarehouse(value).then((warehouse) =>
                applyWarehouse(warehouse, value, setWarehouseName, setWarehouseActive),
              );
            }}
            onClear={() => {
              setWarehouseId("");
              setWarehouseName("");
              setWarehouseActive(null);
            }}
          />
        </div>
      </div>
      <label className="flex w-56 flex-col gap-1 font-label text-label-md text-light-on-surface">
        Requested ship date
        <input
          type="date"
          aria-label="Requested ship date"
          value={shipDay}
          onChange={(event) => setShipDay(event.target.value)}
          className={FIELD_CLASS}
        />
      </label>
      <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Product</th>
              <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Available</th>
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
                          productActive: product ? product.isActive : null,
                        });
                      });
                    }}
                    onClear={() =>
                      updateLine(line.key, { productId: "", productLabel: "", productActive: null })
                    }
                  />
                </td>
                <td className="px-4 py-2 text-right font-mono text-mono-sm">
                  <AvailableStock key={`${warehouseId}:${line.productId}`} productId={line.productId} warehouseId={warehouseId} />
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
          <p className="font-body text-body-md text-light-on-surface-variant">
            A manager or admin can create a sales order.
          </p>
        )}
      </div>
    </form>
  );
}

function AvailableStock({ productId, warehouseId }: { productId: string; warehouseId: string }) {
  const [text, setText] = useState("—");
  useEffect(() => {
    if (!productId || !warehouseId) {
      return;
    }
    let cancelled = false;
    void availableInWarehouse(productId, warehouseId)
      .then((sum) => {
        if (!cancelled) {
          setText(sum);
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
  }, [productId, warehouseId]);
  if (!productId || !warehouseId) {
    return "—";
  }
  return text;
}

function applyCustomer(
  customer: Contact | null,
  id: string,
  setName: (value: string) => void,
  setActive: (value: boolean | null) => void,
) {
  setName(customer ? contactLabel(customer) : id);
  setActive(customer ? customer.isActive : null);
}

function applyWarehouse(
  warehouse: Warehouse | null,
  id: string,
  setName: (value: string) => void,
  setActive: (value: boolean | null) => void,
) {
  setName(warehouse ? warehouseLabel(warehouse) : id);
  setActive(warehouse ? warehouse.isActive : null);
}

function emptyLine(): DraftLine {
  return { key: crypto.randomUUID(), productId: "", productLabel: "", productActive: null, quantity: "" };
}
