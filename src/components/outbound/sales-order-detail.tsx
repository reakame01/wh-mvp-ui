"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLabels } from "@/components/inbound/purchase-order-list";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { errorText, formatTimestamp } from "@/lib/api/master-data";
import {
  allocateSalesOrder,
  cancelSalesOrder,
  confirmSalesOrder,
  fetchCustomer,
  fetchWarehouse,
  getPickList,
  getSalesOrder,
  pickSalesOrder,
  shipSalesOrder,
  type PickList,
  type SalesOrder,
  type SalesOrderStatus,
} from "@/lib/api/outbound";
import { fetchProduct } from "@/lib/api/stock";
import { useSessionStore } from "@/stores/session-store";
import { STATUS_TONE } from "@/components/outbound/sales-order-list";

const STEPS: SalesOrderStatus[] = ["DRAFT", "CONFIRMED", "ALLOCATED", "PICKED", "SHIPPED"];

type Transition = "confirm" | "allocate" | "pick" | "ship" | "cancel";

const COPY: Record<Transition, { title: string; body: (number: string) => string; confirm: string; pending: string }> = {
  confirm: {
    title: "Confirm sales order",
    body: (number) => `Confirm ${number}. The order can then be allocated.`,
    confirm: "Confirm",
    pending: "Confirming…",
  },
  allocate: {
    title: "Allocate sales order",
    body: (number) =>
      `Allocate ${number}. The system reserves stock in this warehouse. If any line is short, nothing is reserved.`,
    confirm: "Allocate",
    pending: "Allocating…",
  },
  pick: {
    title: "Pick sales order",
    body: (number) => `Mark ${number} as picked. Stock stays reserved.`,
    confirm: "Pick",
    pending: "Picking…",
  },
  ship: {
    title: "Ship sales order",
    body: (number) => `Ship ${number}. This posts an issue movement for each allocation.`,
    confirm: "Ship",
    pending: "Shipping…",
  },
  cancel: {
    title: "Cancel sales order",
    body: (number) => `Cancel ${number}. This cannot be undone. Any reservation is released and on-hand is not changed.`,
    confirm: "Cancel order",
    pending: "Cancelling…",
  },
};

export function SalesOrderDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const canWrite = useSessionStore((state) => state.permissions.includes("outbound:write"));
  const canFulfil = useSessionStore((state) => state.permissions.includes("outbound:fulfil"));
  const [pending, setPending] = useState(false);
  const [tab, setTab] = useState<"lines" | "allocations" | "pick">("lines");
  const [confirm, setConfirm] = useState<Transition | null>(null);
  const [load, setLoad] = useState<{ key: string; order: SalesOrder | null; error: string | null }>({
    key: "",
    order: null,
    error: null,
  });
  const [pickList, setPickList] = useState<{ key: string; list: PickList | null; error: string | null }>({
    key: "",
    list: null,
    error: null,
  });
  if (load.key !== id) {
    setLoad({ key: id, order: null, error: null });
  }
  const order = load.key === id ? load.order : null;
  const error = load.key === id ? load.error : null;
  const customers = useLabels(order ? [order.customerId] : [], fetchCustomer);
  const warehouses = useLabels(order ? [order.warehouseId] : [], fetchWarehouse);
  const products = useLabels(order?.lines.map((line) => line.productId) ?? [], fetchProduct);
  const pickKey = order && tab !== "lines" ? `${order.id}:${order.status}:${tab}` : "";
  if (pickList.key !== pickKey) {
    setPickList({ key: pickKey, list: null, error: null });
  }

  useEffect(() => {
    let cancelled = false;
    void getSalesOrder(id)
      .then((loaded) => {
        if (!cancelled) {
          setLoad({ key: id, order: loaded, error: null });
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setLoad({ key: id, order: null, error: errorText(caught) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!pickKey || !order) {
      return;
    }
    let cancelled = false;
    void getPickList(order.id)
      .then((list) => {
        if (!cancelled) {
          setPickList({ key: pickKey, list, error: null });
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setPickList({ key: pickKey, list: null, error: errorText(caught) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [order, pickKey]);

  const runTransition = async (action: Transition) => {
    if (!order || pending) {
      return;
    }
    setPending(true);
    setLoad((current) => ({ ...current, error: null }));
    try {
      const updated = await runAction(action, order.id);
      setLoad({ key: id, order: updated, error: null });
      setConfirm(null);
    } catch (caught: unknown) {
      setLoad((current) => ({ ...current, error: errorText(caught) }));
      setConfirm(null);
    } finally {
      setPending(false);
    }
  };

  if (error && !order) {
    return (
      <p role="alert" className="font-body text-body-md text-light-error">
        {error}
      </p>
    );
  }
  if (!order) {
    return <p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>;
  }

  const customer = customers.get(order.customerId);
  const warehouse = warehouses.get(order.warehouseId);
  const canCancel = order.status === "DRAFT" || order.status === "CONFIRMED" || order.status === "ALLOCATED" || order.status === "PICKED";
  const items = pickList.key === pickKey ? pickList.list?.items ?? [] : [];
  const pickError = pickList.key === pickKey ? pickList.error : null;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4" data-print-hide>
        <div>
          <p className="font-label text-label-md text-light-on-surface-variant">
            <Link href="/sales-orders" className="hover:underline">
              Sales orders
            </Link>
          </p>
          <h1 className="font-headline text-headline-md text-light-on-surface">{order.number}</h1>
          <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
            {customer ? customer.name : order.customerId}
            {" · "}
            {warehouse ? `${warehouse.code} · ${warehouse.name}` : order.warehouseId}
            {order.requestedShipAt ? ` · Requested ${formatTimestamp(order.requestedShipAt)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={STATUS_TONE[order.status]}>{order.status}</StatusBadge>
          {canWrite && order.status === "DRAFT" ? (
            <ActionButton onClick={() => setConfirm("confirm")}>Confirm</ActionButton>
          ) : null}
          {canWrite && order.status === "CONFIRMED" ? (
            <ActionButton onClick={() => setConfirm("allocate")}>Allocate</ActionButton>
          ) : null}
          {canFulfil && order.status === "ALLOCATED" ? (
            <ActionButton onClick={() => setConfirm("pick")}>Pick</ActionButton>
          ) : null}
          {canFulfil && order.status === "PICKED" ? (
            <ActionButton onClick={() => setConfirm("ship")}>Ship</ActionButton>
          ) : null}
          {canWrite && canCancel ? (
            <button
              type="button"
              onClick={() => setConfirm("cancel")}
              className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-md text-light-on-surface"
            >
              Cancel
            </button>
          ) : null}
        </div>
      </div>
      <Stepper status={order.status} />
      {error ? (
        <p role="alert" className="font-body text-body-md text-light-error" data-print-hide>
          {error}
        </p>
      ) : null}
      <div className="flex gap-2" data-print-hide>
        <TabButton active={tab === "lines"} onClick={() => setTab("lines")}>
          Lines
        </TabButton>
        <TabButton active={tab === "allocations"} onClick={() => setTab("allocations")}>
          Allocations
        </TabButton>
        <TabButton active={tab === "pick"} onClick={() => setTab("pick")}>
          Pick list
        </TabButton>
      </div>
      {tab === "lines" ? (
        <LinesTable order={order} productLabel={(productId) => labelFor(products.get(productId), productId)} />
      ) : null}
      {tab === "allocations" ? (
        <AllocationTable items={items} error={pickError} productLabel={(productId) => labelFor(products.get(productId), productId)} />
      ) : null}
      {tab === "pick" ? (
        <PickListView
          number={order.number}
          items={items}
          error={pickError}
          productLabel={(productId) => labelFor(products.get(productId), productId)}
        />
      ) : null}
      {confirm ? (
        <ConfirmDialog
          open
          title={COPY[confirm].title}
          body={COPY[confirm].body(order.number)}
          tone={confirm === "cancel" ? "error" : "info"}
          confirmLabel={pending ? COPY[confirm].pending : COPY[confirm].confirm}
          onCancel={() => setConfirm(null)}
          onConfirm={() => void runTransition(confirm)}
        />
      ) : null}
    </section>
  );
}

function Stepper({ status }: { status: SalesOrderStatus }) {
  if (status === "CANCELLED") {
    return (
      <p className="font-body text-body-md text-light-on-surface-variant" data-print-hide>
        This sales order is cancelled. No later step is complete.
      </p>
    );
  }
  const current = STEPS.indexOf(status);
  return (
    <ol className="flex flex-wrap gap-2" data-print-hide>
      {STEPS.map((step, index) => {
        const state = index < current ? "done" : index === current ? "current" : "later";
        return (
          <li
            key={step}
            className={`rounded px-3 py-1 font-label text-label-md ${
              state === "current"
                ? "bg-light-primary text-light-on-primary"
                : state === "done"
                  ? "bg-light-primary-tint text-light-on-primary-tint"
                  : "border border-light-outline-variant text-light-on-surface-variant"
            }`}
          >
            {step}
          </li>
        );
      })}
    </ol>
  );
}

function LinesTable({
  order,
  productLabel,
}: {
  order: SalesOrder;
  productLabel: (productId: string) => string;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
            <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Line</th>
            <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Product</th>
            <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Ordered</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((line) => (
            <tr key={line.id} className="border-t border-light-outline-variant">
              <td className="px-4 py-2 font-mono text-mono-sm">{line.lineNumber}</td>
              <td className="px-4 py-2 font-mono text-mono-sm">{productLabel(line.productId)}</td>
              <td className="px-4 py-2 text-right font-mono text-mono-sm">{line.orderedQty}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AllocationTable({
  items,
  error,
  productLabel,
}: {
  items: PickList["items"];
  error: string | null;
  productLabel: (productId: string) => string;
}) {
  if (error) {
    return <p role="alert" className="font-body text-body-md text-light-error">{error}</p>;
  }
  if (items.length === 0) {
    return <p className="font-body text-body-md text-light-on-surface-variant">No active allocations for this sales order.</p>;
  }
  return (
    <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
            <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Bin</th>
            <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">SKU</th>
            <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Product</th>
            <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Quantity</th>
            <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Status</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.allocationId} className="border-t border-light-outline-variant">
              <td className="px-4 py-2 font-mono text-mono-sm">{item.locationCode}</td>
              <td className="px-4 py-2 font-mono text-mono-sm">{item.sku}</td>
              <td className="px-4 py-2 font-mono text-mono-sm">{productLabel(item.productId)}</td>
              <td className="px-4 py-2 text-right font-mono text-mono-sm">{item.quantity}</td>
              <td className="px-4 py-2 font-mono text-mono-sm">ACTIVE</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PickListView({
  number,
  items,
  error,
  productLabel,
}: {
  number: string;
  items: PickList["items"];
  error: string | null;
  productLabel: (productId: string) => string;
}) {
  const groups = new Map<string, PickList["items"]>();
  for (const item of items) {
    const rows = groups.get(item.locationCode) ?? [];
    rows.push(item);
    groups.set(item.locationCode, rows);
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3" data-print-hide>
        <p className="font-body text-body-md text-light-on-surface-variant">Grouped by bin for {number}.</p>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-md text-light-on-surface"
        >
          Print
        </button>
      </div>
      {error ? <p role="alert" className="font-body text-body-md text-light-error">{error}</p> : null}
      {!error && items.length === 0 ? (
        <p className="font-body text-body-md text-light-on-surface-variant">No active allocations for this sales order.</p>
      ) : null}
      {[...groups.entries()].map(([locationCode, rows]) => (
        <section key={locationCode} className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
          <h2 className="border-b border-light-outline-variant bg-light-surface-container-low px-4 py-2 font-mono text-mono-sm text-light-on-surface">
            {locationCode}
          </h2>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr>
                <th className="px-4 py-2 font-label text-label-sm text-light-on-surface-variant uppercase">SKU</th>
                <th className="px-4 py-2 font-label text-label-sm text-light-on-surface-variant uppercase">Name</th>
                <th className="px-4 py-2 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Quantity</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.allocationId} className="border-t border-light-outline-variant">
                  <td className="px-4 py-2 font-mono text-mono-sm">{item.sku}</td>
                  <td className="px-4 py-2 font-body text-body-md">{productName(productLabel(item.productId))}</td>
                  <td className="px-4 py-2 text-right font-mono text-mono-sm">{item.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}

function ActionButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} className="rounded bg-light-primary px-3 py-1.5 font-label text-label-md text-light-on-primary">
      {children}
    </button>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded px-3 py-1.5 font-label text-label-md ${active ? "bg-light-primary text-light-on-primary" : "border border-light-outline-variant text-light-on-surface"}`}
    >
      {children}
    </button>
  );
}

function labelFor(product: { sku: string; name: string } | null | undefined, id: string): string {
  return product ? `${product.sku} · ${product.name}` : id;
}

function productName(label: string): string {
  const split = label.split(" · ");
  return split.length > 1 ? split.slice(1).join(" · ") : label;
}

async function runAction(action: Transition, id: string): Promise<SalesOrder> {
  if (action === "confirm") {
    return confirmSalesOrder(id);
  }
  if (action === "allocate") {
    return allocateSalesOrder(id);
  }
  if (action === "pick") {
    return pickSalesOrder(id);
  }
  if (action === "ship") {
    return shipSalesOrder(id);
  }
  return cancelSalesOrder(id);
}
