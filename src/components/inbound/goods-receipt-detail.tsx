"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLabels } from "@/components/inbound/purchase-order-list";
import { errorText, formatTimestamp } from "@/lib/api/master-data";
import {
  getGoodsReceipt,
  getPurchaseOrder,
  type GoodsReceipt,
  type PurchaseOrder,
} from "@/lib/api/inbound";
import { fetchLocation, fetchProduct } from "@/lib/api/stock";

export function GoodsReceiptDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [load, setLoad] = useState<{
    key: string;
    receipt: GoodsReceipt | null;
    error: string | null;
  }>({ key: "", receipt: null, error: null });
  if (load.key !== id) {
    setLoad({ key: id, receipt: null, error: null });
  }
  const receipt = load.key === id ? load.receipt : null;
  const error = load.key === id ? load.error : null;
  const products = useLabels(receipt?.lines.map((line) => line.productId) ?? [], fetchProduct);
  const locations = useLabels(receipt?.lines.map((line) => line.locationId) ?? [], fetchLocation);
  const orders = useLabels(receipt ? [receipt.purchaseOrderId] : [], loadPurchaseOrder);

  useEffect(() => {
    let cancelled = false;
    void getGoodsReceipt(id)
      .then((loaded) => {
        if (!cancelled) {
          setLoad({ key: id, receipt: loaded, error: null });
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setLoad({ key: id, receipt: null, error: errorText(caught) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error && !receipt) {
    return <p role="alert" className="font-body text-body-md text-light-error">{error}</p>;
  }
  if (!receipt) {
    return <p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>;
  }
  const order = orders.get(receipt.purchaseOrderId);

  return (
    <section className="flex flex-col gap-5">
      <div>
        <p className="font-label text-label-md text-light-on-surface-variant">
          <Link href="/goods-receipts" className="hover:underline">Goods receipts</Link>
        </p>
        <h1 className="font-headline text-headline-md text-light-on-surface">{receipt.number}</h1>
        <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
          Purchase order{" "}
          <Link href={`/purchase-orders/${receipt.purchaseOrderId}`} className="font-mono text-mono-sm text-light-primary hover:underline">
            {order?.number ?? receipt.purchaseOrderId}
          </Link>
          {" · "}
          {formatTimestamp(receipt.createdAt)}
          {" · "}
          <span className="font-mono text-mono-sm">{receipt.createdByUserId}</span>
        </p>
      </div>
      <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Product</th>
              <th className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">Bin</th>
              <th className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase">Quantity received</th>
            </tr>
          </thead>
          <tbody>
            {receipt.lines.map((line) => {
              const product = products.get(line.productId);
              const location = locations.get(line.locationId);
              return (
                <tr key={line.id} className="border-t border-light-outline-variant">
                  <td className="px-4 py-2 font-mono text-mono-sm">
                    {product ? `${product.sku} · ${product.name}` : line.productId}
                  </td>
                  <td className="px-4 py-2 font-mono text-mono-sm">
                    {location ? `${location.code} · ${location.name}` : line.locationId}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-mono-sm">{line.quantityReceived}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function loadPurchaseOrder(id: string): Promise<PurchaseOrder | null> {
  return getPurchaseOrder(id).catch(() => null);
}
