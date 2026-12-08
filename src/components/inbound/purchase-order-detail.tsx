"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supplierName, useLabels } from "@/components/inbound/purchase-order-list";
import { ReceiveForm } from "@/components/inbound/receive-form";
import {
  ListLayout,
  usePagedResource,
} from "@/components/list/list-layout";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { errorText, formatTimestamp } from "@/lib/api/master-data";
import {
  INBOUND_PAGE_SIZE,
  cancelPurchaseOrder,
  fetchSupplier,
  getPurchaseOrder,
  listGoodsReceipts,
  remainingQuantity,
  submitPurchaseOrder,
  type PurchaseOrder,
  type PurchaseOrderStatus,
} from "@/lib/api/inbound";
import { decimalToScaled, fetchProduct } from "@/lib/api/stock";
import { useSessionStore } from "@/stores/session-store";

const STATUS_TONE: Record<PurchaseOrderStatus, StatusTone> = {
  DRAFT: "neutral",
  ORDERED: "info",
  PARTIALLY_RECEIVED: "warning",
  RECEIVED: "success",
  CANCELLED: "error",
};

export function PurchaseOrderDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const canWrite = useSessionStore((state) => state.permissions.includes("inbound:write"));
  const [pending, setPending] = useState(false);
  const [tab, setTab] = useState<"lines" | "receipts">("lines");
  const [confirm, setConfirm] = useState<"submit" | "cancel" | null>(null);
  const [receiving, setReceiving] = useState(false);
  const [receiptPage, setReceiptPage] = useState(1);
  const [receiptOrderId, setReceiptOrderId] = useState("");
  if (receiptOrderId !== id) {
    setReceiptOrderId(id);
    setReceiptPage(1);
  }
  const [load, setLoad] = useState<{
    key: string;
    order: PurchaseOrder | null;
    error: string | null;
  }>({ key: "", order: null, error: null });
  const requestKey = id;
  if (load.key !== requestKey) {
    setLoad({ key: requestKey, order: null, error: null });
  }
  const order = load.key === requestKey ? load.order : null;
  const error = load.key === requestKey ? load.error : null;
  const suppliers = useLabels(order ? [order.supplierId] : [], fetchSupplier);
  const products = useLabels(order?.lines.map((line) => line.productId) ?? [], fetchProduct);
  const receipts = usePagedResource(
    tab === "receipts" && order
      ? { page: receiptPage, pageSize: INBOUND_PAGE_SIZE, purchaseOrderId: order.id }
      : null,
    listGoodsReceipts,
    order?.updatedAt ?? "",
  );

  useEffect(() => {
    let cancelled = false;
    void getPurchaseOrder(id)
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

  const runTransition = async (action: "submit" | "cancel") => {
    if (!order || pending) {
      return;
    }
    setPending(true);
    setLoad((current) => ({ ...current, error: null }));
    try {
      const updated = action === "submit" ? await submitPurchaseOrder(order.id) : await cancelPurchaseOrder(order.id);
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
    return <p role="alert" className="font-body text-body-md text-light-error">{error}</p>;
  }
  if (!order) {
    return <p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>;
  }

  const canReceive = order.status === "ORDERED" || order.status === "PARTIALLY_RECEIVED";
  const canCancel = order.status === "DRAFT" || order.status === "ORDERED";

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-label text-label-md text-light-on-surface-variant">
            <Link href="/purchase-orders" className="hover:underline">Purchase orders</Link>
          </p>
          <h1 className="font-headline text-headline-md text-light-on-surface">{order.number}</h1>
          <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
            {supplierName(suppliers.get(order.supplierId), order.supplierId)}
            {order.expectedAt ? ` · Expected ${formatTimestamp(order.expectedAt)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={STATUS_TONE[order.status]}>{order.status}</StatusBadge>
          {canWrite && order.status === "DRAFT" ? (
            <button type="button" onClick={() => setConfirm("submit")} className="rounded bg-light-primary px-3 py-1.5 font-label text-label-md text-light-on-primary">
              Submit
            </button>
          ) : null}
          {canWrite && canReceive ? (
            <button
              type="button"
              aria-pressed={receiving}
              onClick={() => setReceiving(true)}
              className="rounded bg-light-primary px-3 py-1.5 font-label text-label-md text-light-on-primary"
            >
              Receive goods
            </button>
          ) : null}
          {canWrite && canCancel ? (
            <button type="button" onClick={() => setConfirm("cancel")} className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-md text-light-on-surface">
              Cancel
            </button>
          ) : null}
        </div>
      </div>
      {error ? <p role="alert" className="font-body text-body-md text-light-error">{error}</p> : null}
      {receiving && canWrite ? (
        <ReceiveForm
          order={order}
          onPosted={() => {
            void getPurchaseOrder(id).then((loaded) => {
              setLoad({ key: id, order: loaded, error: null });
            });
          }}
          onClose={() => setReceiving(false)}
        />
      ) : null}
      <div className="flex gap-2">
        <TabButton active={tab === "lines"} onClick={() => setTab("lines")}>Lines</TabButton>
        <TabButton active={tab === "receipts"} onClick={() => setTab("receipts")}>Receipts</TabButton>
      </div>
      {tab === "lines" ? (
        <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Product</th>
                <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Ordered</th>
                <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Received</th>
                <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Remaining</th>
                <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Progress</th>
              </tr>
            </thead>
            <tbody>
              {order.lines.map((line) => {
                const product = products.get(line.productId);
                const remaining = remainingQuantity(line.orderedQty, line.receivedQty);
                return (
                  <tr key={line.id} className="border-t border-light-outline-variant">
                    <td className="px-4 py-2 font-mono text-mono-sm">
                      {product ? `${product.sku} · ${product.name}` : line.productId}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-mono-sm">{line.orderedQty}</td>
                    <td className="px-4 py-2 text-right font-mono text-mono-sm">{line.receivedQty}</td>
                    <td className="px-4 py-2 text-right font-mono text-mono-sm">{remaining ?? "—"}</td>
                    <td className="px-4 py-2">
                      <div className="h-1.5 w-28 overflow-hidden rounded bg-light-surface-container">
                        <div
                          className="h-full bg-light-primary"
                          style={{ width: `${fillPercent(line.orderedQty, line.receivedQty)}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <ListLayout
          embedded
          title="Receipts"
          showSearch={false}
          showStatus={false}
          query={{ search: "", status: "ALL", sort: "default", page: receiptPage }}
          onQueryChange={(next) => setReceiptPage(next.page)}
          meta={receipts.meta}
          loadState={receipts.loadState}
          errorMessage={receipts.errorMessage}
          rows={receipts.rows}
          rowKey={(row) => row.id}
          emptyLabel="No goods receipts for this purchase order."
          columns={[
            {
              key: "number",
              header: "GRN number",
              render: (row) => (
                <Link href={`/goods-receipts/${row.id}`} className="font-mono text-mono-sm text-light-primary hover:underline">
                  {row.number}
                </Link>
              ),
            },
            {
              key: "status",
              header: "PO status",
              render: (row) => row.purchaseOrderStatus,
            },
            {
              key: "created",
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
      )}
      <ConfirmDialog
        open={confirm === "submit"}
        title="Submit purchase order"
        body="This moves the draft to ordered. Lines cannot be changed after submit."
        confirmLabel={pending ? "Submitting…" : "Submit"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => void runTransition("submit")}
      />
      <ConfirmDialog
        open={confirm === "cancel"}
        title="Cancel purchase order"
        body="Cancel is only allowed before any goods are received."
        tone="error"
        confirmLabel={pending ? "Cancelling…" : "Cancel order"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => void runTransition("cancel")}
      />
    </section>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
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

function fillPercent(orderedQty: string, receivedQty: string): number {
  const ordered = decimalToScaled(orderedQty);
  const received = decimalToScaled(receivedQty);
  if (ordered === null || received === null || ordered <= BigInt(0)) {
    return 0;
  }
  const percent = Number((received * BigInt(100)) / ordered);
  if (percent < 0) {
    return 0;
  }
  return percent > 100 ? 100 : percent;
}
