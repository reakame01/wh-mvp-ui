"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLabels } from "@/components/inbound/purchase-order-list";
import { STATUS_TONE, warehouseLabel } from "@/components/transfer/transfer-list";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { errorText, formatTimestamp } from "@/lib/api/master-data";
import { fetchProduct } from "@/lib/api/stock";
import {
  cancelTransfer,
  dispatchTransfer,
  fetchWarehouse,
  getTransfer,
  receiveTransfer,
  type StockTransfer,
  type TransferStatus,
} from "@/lib/api/transfer";
import { useSessionStore } from "@/stores/session-store";

const STEPS: { status: TransferStatus; label: string }[] = [
  { status: "DRAFT", label: "Draft" },
  { status: "IN_TRANSIT", label: "In transit" },
  { status: "RECEIVED", label: "Received" },
];

const IN_TRANSIT_SENTENCE = "This quantity is on the transfer, not in either bin.";

type Transition = "dispatch" | "receive" | "cancel";

const COPY: Record<Transition, { title: string; body: (number: string) => string; confirm: string; pending: string }> = {
  dispatch: {
    title: "Dispatch transfer",
    body: (number) =>
      `Dispatch ${number}. Stock leaves the source bins. If any line is short, nothing is moved.`,
    confirm: "Dispatch",
    pending: "Dispatching…",
  },
  receive: {
    title: "Receive transfer",
    body: (number) => `Receive ${number}. Every line arrives in its destination bin.`,
    confirm: "Receive",
    pending: "Receiving…",
  },
  cancel: {
    title: "Cancel transfer",
    body: (number) => `Cancel ${number}. This cannot be undone. Stock has not left the source bins.`,
    confirm: "Cancel transfer",
    pending: "Cancelling…",
  },
};

export function TransferDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const canWrite = useSessionStore((state) => state.permissions.includes("transfer:write"));
  const canFulfil = useSessionStore((state) => state.permissions.includes("transfer:fulfil"));
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState<Transition | null>(null);
  const [load, setLoad] = useState<{ key: string; transfer: StockTransfer | null; error: string | null }>({
    key: "",
    transfer: null,
    error: null,
  });
  if (load.key !== id) {
    setLoad({ key: id, transfer: null, error: null });
  }
  const transfer = load.key === id ? load.transfer : null;
  const error = load.key === id ? load.error : null;
  const warehouses = useLabels(
    transfer ? [transfer.fromWarehouseId, transfer.toWarehouseId] : [],
    fetchWarehouse,
  );
  const products = useLabels(transfer?.lines.map((line) => line.productId) ?? [], fetchProduct);

  useEffect(() => {
    let cancelled = false;
    void getTransfer(id)
      .then((loaded) => {
        if (!cancelled) {
          setLoad({ key: id, transfer: loaded, error: null });
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setLoad({ key: id, transfer: null, error: errorText(caught) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const runTransition = async (action: Transition) => {
    if (!transfer || pending) {
      return;
    }
    setPending(true);
    setLoad((current) => ({ ...current, error: null }));
    try {
      const updated = await runAction(action, transfer.id);
      setLoad({ key: id, transfer: updated, error: null });
      setConfirm(null);
    } catch (caught: unknown) {
      setLoad((current) => ({ ...current, error: errorText(caught) }));
      setConfirm(null);
    } finally {
      setPending(false);
    }
  };

  if (error && !transfer) {
    return (
      <p role="alert" className="font-body text-body-md text-light-error">
        {error}
      </p>
    );
  }
  if (!transfer) {
    return <p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>;
  }

  const fromWarehouse = warehouses.get(transfer.fromWarehouseId);
  const toWarehouse = warehouses.get(transfer.toWarehouseId);

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-label text-label-md text-light-on-surface-variant">
            <Link href="/transfers" className="hover:underline">
              Transfers
            </Link>
          </p>
          <h1 className="font-headline text-headline-md text-light-on-surface">{transfer.number}</h1>
          <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
            {warehouseLabel(fromWarehouse, transfer.fromWarehouseId)}
            {" → "}
            {warehouseLabel(toWarehouse, transfer.toWarehouseId)}
          </p>
          {transfer.note ? <p className="mt-1 font-body text-body-md text-light-on-surface">{transfer.note}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={STATUS_TONE[transfer.status]}>{transfer.status}</StatusBadge>
          {canFulfil && transfer.status === "DRAFT" ? (
            <ActionButton onClick={() => setConfirm("dispatch")}>Dispatch</ActionButton>
          ) : null}
          {canFulfil && transfer.status === "IN_TRANSIT" ? (
            <ActionButton onClick={() => setConfirm("receive")}>Receive</ActionButton>
          ) : null}
          {canWrite && transfer.status === "DRAFT" ? (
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
      <Stepper status={transfer.status} />
      <Timestamps transfer={transfer} />
      {transfer.status === "IN_TRANSIT" ? (
        <p className="font-body text-body-md text-light-on-surface">{IN_TRANSIT_SENTENCE}</p>
      ) : null}
      {error ? (
        <p role="alert" className="font-body text-body-md text-light-error">
          {error}
        </p>
      ) : null}
      <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Line</th>
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Product</th>
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">From bin</th>
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">To bin</th>
              <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Quantity</th>
            </tr>
          </thead>
          <tbody>
            {transfer.lines.map((line) => (
              <tr key={line.id} className="border-t border-light-outline-variant">
                <td className="px-4 py-2 font-mono text-mono-sm">{line.lineNumber}</td>
                <td className="px-4 py-2 font-mono text-mono-sm">
                  {productLabel(line.productSku, products.get(line.productId), line.productId)}
                </td>
                <td className="px-4 py-2 font-mono text-mono-sm">{line.fromLocationCode}</td>
                <td className="px-4 py-2 font-mono text-mono-sm">{line.toLocationCode}</td>
                <td className="px-4 py-2 text-right font-mono text-mono-sm">{line.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {confirm ? (
        <ConfirmDialog
          open
          title={COPY[confirm].title}
          body={COPY[confirm].body(transfer.number)}
          tone={confirm === "cancel" ? "error" : "info"}
          confirmLabel={pending ? COPY[confirm].pending : COPY[confirm].confirm}
          onCancel={() => setConfirm(null)}
          onConfirm={() => void runTransition(confirm)}
        />
      ) : null}
    </section>
  );
}

function Stepper({ status }: { status: TransferStatus }) {
  if (status === "CANCELLED") {
    return (
      <div className="flex flex-col gap-2">
        <ol className="flex flex-wrap gap-2">
          {STEPS.map((step) => (
            <li
              key={step.status}
              className="rounded border border-light-outline-variant px-3 py-1 font-label text-label-md text-light-on-surface-variant"
            >
              {step.label}
            </li>
          ))}
        </ol>
        <p className="font-body text-body-md text-light-on-surface-variant">
          This transfer is cancelled. No later step is complete.
        </p>
      </div>
    );
  }
  const current = STEPS.findIndex((step) => step.status === status);
  return (
    <ol className="flex flex-wrap gap-2">
      {STEPS.map((step, index) => {
        const state = index < current ? "done" : index === current ? "current" : "later";
        return (
          <li
            key={step.status}
            className={`rounded px-3 py-1 font-label text-label-md ${
              state === "current"
                ? "bg-light-primary text-light-on-primary"
                : state === "done"
                  ? "bg-light-primary-tint text-light-on-primary-tint"
                  : "border border-light-outline-variant text-light-on-surface-variant"
            }`}
          >
            {step.label}
          </li>
        );
      })}
    </ol>
  );
}

function Timestamps({ transfer }: { transfer: StockTransfer }) {
  const parts = [
    transfer.dispatchedAt ? `Dispatched ${formatTimestamp(transfer.dispatchedAt)}` : null,
    transfer.receivedAt ? `Received ${formatTimestamp(transfer.receivedAt)}` : null,
    transfer.cancelledAt ? `Cancelled ${formatTimestamp(transfer.cancelledAt)}` : null,
  ].filter((part): part is string => part !== null);
  if (parts.length === 0) {
    return null;
  }
  return <p className="font-body text-body-md text-light-on-surface-variant">{parts.join(" · ")}</p>;
}

function ActionButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded bg-light-primary px-3 py-1.5 font-label text-label-md text-light-on-primary"
    >
      {children}
    </button>
  );
}

function productLabel(
  sku: string,
  product: { name: string } | null | undefined,
  id: string,
): string {
  if (product) {
    return `${sku} · ${product.name}`;
  }
  return sku || id;
}

async function runAction(action: Transition, id: string): Promise<StockTransfer> {
  if (action === "dispatch") {
    return dispatchTransfer(id);
  }
  if (action === "receive") {
    return receiveTransfer(id);
  }
  return cancelTransfer(id);
}
