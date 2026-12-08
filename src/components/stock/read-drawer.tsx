"use client";

import type { ReactNode } from "react";
import { formatSignedDelta } from "@/lib/api/stock";

export function ReadDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) {
    return null;
  }
  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-light-on-surface/40"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="read-drawer-title"
        className="flex h-full w-full max-w-md flex-col border-l border-light-outline-variant bg-light-surface-container-lowest shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-light-outline-variant px-6 py-4">
          <div>
            <h2 id="read-drawer-title" className="font-headline text-headline-sm text-light-on-surface">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded px-2 py-1 font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            Close
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-4 overflow-auto p-6">{children}</div>
      </div>
    </div>
  );
}

export function QuantityText({ value, signed = false }: { value: string; signed?: boolean }) {
  const text = signed ? formatSignedDelta(value) : value;
  const negative = text.startsWith("-");
  return (
    <span className={`font-mono text-mono-sm tabular-nums ${negative ? "text-light-error" : ""}`}>
      {text}
    </span>
  );
}

export function DrawerField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-label text-label-md text-light-on-surface-variant">{label}</dt>
      <dd className="mt-1 text-light-on-surface">{children}</dd>
    </div>
  );
}
