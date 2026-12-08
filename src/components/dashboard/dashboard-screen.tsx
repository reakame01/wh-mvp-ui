"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PAGE_COPY } from "@/components/shell/navigation";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import {
  getDashboardSummary,
  type DashboardMovement,
  type DashboardSummary,
} from "@/lib/api/dashboard";
import { errorText, formatTimestamp } from "@/lib/api/master-data";
import { ALL_WAREHOUSES, useSessionStore } from "@/stores/session-store";

const PURCHASE_ORDER_STATUSES = ["ORDERED", "PARTIALLY_RECEIVED"] as const;
const SALES_ORDER_STATUSES = ["CONFIRMED", "ALLOCATED", "PICKED"] as const;
const TRANSFER_STATUSES = ["DRAFT", "IN_TRANSIT"] as const;

const STATUS_TONE: Record<string, StatusTone> = {
  ORDERED: "info",
  PARTIALLY_RECEIVED: "warning",
  CONFIRMED: "info",
  ALLOCATED: "info",
  PICKED: "warning",
  DRAFT: "neutral",
  IN_TRANSIT: "info",
  RECEIPT: "success",
  ISSUE: "error",
  TRANSFER_OUT: "info",
  TRANSFER_IN: "info",
  ADJUSTMENT: "warning",
};

export function DashboardScreen() {
  const router = useRouter();
  const warehouseId = useSessionStore((state) => state.warehouseId);
  const scopedWarehouse = warehouseId === ALL_WAREHOUSES ? undefined : warehouseId;
  const requestToken = useRef(0);
  const [seenWarehouse, setSeenWarehouse] = useState(warehouseId);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(true);
  const copy = PAGE_COPY["/"];

  if (seenWarehouse !== warehouseId) {
    setSeenWarehouse(warehouseId);
    setSummary(null);
    setError(null);
    setPending(true);
  }

  useEffect(() => {
    const token = requestToken.current + 1;
    requestToken.current = token;
    void getDashboardSummary(scopedWarehouse)
      .then((next) => {
        if (requestToken.current === token) {
          setSummary(next);
        }
      })
      .catch((cause: unknown) => {
        if (requestToken.current === token) {
          setSummary(null);
          setError(errorText(cause));
        }
      })
      .finally(() => {
        if (requestToken.current === token) {
          setPending(false);
        }
      });
  }, [scopedWarehouse]);

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">{copy.title}</h1>
          <p className="mt-0.5 font-body text-body-md text-light-on-surface-variant">
            {copy.description}
          </p>
        </div>
        {summary ? (
          <p className="font-mono text-mono-sm text-light-on-surface-variant">
            As of {formatTimestamp(summary.asOf)}
          </p>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="font-body text-body-md text-light-error">
          {error}
        </p>
      ) : null}
      {pending && !summary ? (
        <p className="font-body text-body-md text-light-on-surface-variant">Loading dashboard…</p>
      ) : null}

      {summary ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <ValueCard
              label="On-hand value"
              amount={summary.stockValue.onHand}
              currency={summary.currency}
            />
            <ValueCard
              label="In-transit value"
              amount={summary.stockValue.inTransit}
              currency={summary.currency}
            />
          </div>
          {summary.stockValue.productsWithStockWithoutCost > 0 ? (
            <p className="font-body text-body-md text-light-on-warning-container">
              <span className="inline-flex rounded-sm bg-light-warning-container px-2 py-0.5">
                {summary.stockValue.productsWithStockWithoutCost} products with stock but no
                standard cost.
              </span>
            </p>
          ) : null}

          <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
            <CardHeader
              title="Low stock"
              detail={`${summary.lowStock.count}`}
              href="/stock/balances?lowStock=true"
            />
            {summary.lowStock.items.length === 0 ? (
              <p className="px-5 py-8 text-center font-body text-body-md text-light-on-surface-variant">
                No products are at or below their reorder point.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                      {["SKU", "Name", "Available", "Reorder point"].map((header) => (
                        <th
                          key={header}
                          scope="col"
                          className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {summary.lowStock.items.map((item) => (
                      <tr
                        key={item.productId}
                        className="cursor-pointer"
                        onClick={() =>
                          router.push(
                            `/stock/balances?lowStock=true&productId=${encodeURIComponent(item.productId)}`,
                          )
                        }
                      >
                        <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface">
                          {item.sku}
                        </td>
                        <td className="px-4 py-3 font-body text-body-md text-light-on-surface">
                          {item.name}
                        </td>
                        <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface">
                          {item.available}
                        </td>
                        <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface">
                          {item.reorderPoint}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
            <CardHeader title="Recent movements" href="/stock/movements" />
            {summary.recentMovements.length === 0 ? (
              <p className="px-5 py-8 text-center font-body text-body-md text-light-on-surface-variant">
                No stock movements yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                      {["Time", "Type", "SKU", "Bin", "Quantity"].map((header) => (
                        <th
                          key={header}
                          scope="col"
                          className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {summary.recentMovements.map((movement) => (
                      <tr
                        key={movement.id}
                        className="cursor-pointer"
                        onClick={() =>
                          router.push(
                            `/stock/movements?movementId=${encodeURIComponent(movement.id)}`,
                          )
                        }
                      >
                        <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface">
                          {formatTimestamp(movement.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <MovementType type={movement.type} />
                        </td>
                        <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface">
                          {movement.sku}
                        </td>
                        <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface">
                          {movement.locationCode}
                        </td>
                        <td
                          className={`px-4 py-3 font-mono text-mono-sm ${quantityClass(movement.quantityDelta)}`}
                        >
                          {movement.quantityDelta}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <CounterCard title="Purchase orders" note="Purchase orders are counted for the whole company.">
              {PURCHASE_ORDER_STATUSES.map((status) => (
                <CounterLink
                  key={status}
                  href={`/purchase-orders?poStatus=${status}`}
                  status={status}
                  count={summary.openDocuments.purchaseOrders[status]}
                />
              ))}
            </CounterCard>
            <CounterCard title="Sales orders">
              {SALES_ORDER_STATUSES.map((status) => (
                <CounterLink
                  key={status}
                  href={salesOrderHref(status, scopedWarehouse)}
                  status={status}
                  count={summary.openDocuments.salesOrders[status]}
                />
              ))}
            </CounterCard>
            <CounterCard title="Transfers">
              {TRANSFER_STATUSES.map((status) => (
                <CounterLink
                  key={status}
                  href={`/transfers?trStatus=${status}`}
                  status={status}
                  count={summary.openDocuments.transfers[status]}
                />
              ))}
            </CounterCard>
          </section>
        </>
      ) : null}
    </section>
  );
}

function ValueCard({
  label,
  amount,
  currency,
}: {
  label: string;
  amount: string;
  currency: string;
}) {
  return (
    <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-sm">
      <h2 className="font-label text-label-md text-light-on-surface-variant">{label}</h2>
      <p className="mt-2 font-mono text-title-lg text-light-on-surface">
        {amount} {currency}
      </p>
    </section>
  );
}

function CardHeader({
  title,
  detail,
  href,
}: {
  title: string;
  detail?: string;
  href: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-light-outline-variant px-5 py-4">
      <h2 className="font-headline text-title-lg text-light-on-surface">
        {title}
        {detail ? (
          <span className="ml-2 font-mono text-mono-sm text-light-on-surface-variant">{detail}</span>
        ) : null}
      </h2>
      <Link href={href} className="font-label text-label-md text-light-primary">
        View all
      </Link>
    </div>
  );
}

function CounterCard({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-sm">
      <h2 className="font-headline text-title-lg text-light-on-surface">{title}</h2>
      {note ? <p className="font-body text-body-sm text-light-on-surface-variant">{note}</p> : null}
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

function CounterLink({
  href,
  status,
  count,
}: {
  href: string;
  status: string;
  count: number;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-3 rounded border border-light-outline-variant px-3 py-2"
    >
      <StatusBadge tone={STATUS_TONE[status] ?? "neutral"}>{status}</StatusBadge>
      <span className="font-mono text-mono-sm text-light-on-surface">{count}</span>
    </Link>
  );
}

function MovementType({ type }: { type: DashboardMovement["type"] }) {
  return <StatusBadge tone={STATUS_TONE[type] ?? "neutral"}>{type}</StatusBadge>;
}

function salesOrderHref(status: string, warehouseId: string | undefined): string {
  const params = new URLSearchParams({ soStatus: status });
  if (warehouseId) {
    params.set("warehouseId", warehouseId);
  }
  return `/sales-orders?${params.toString()}`;
}

function quantityClass(value: string): string {
  if (value.startsWith("-")) {
    return "text-light-error";
  }
  if (/^0+(\.0+)?$/.test(value)) {
    return "text-light-on-surface";
  }
  return "text-light-secondary";
}
