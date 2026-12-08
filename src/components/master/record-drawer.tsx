"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { errorText } from "@/lib/api/master-data";

const FIELD_CLASS =
  "w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary disabled:bg-light-surface-container-low";

export function TextField({
  id,
  label,
  value,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-label-md text-light-on-surface">
        {label}
      </label>
      <input
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={FIELD_CLASS}
      />
    </div>
  );
}

export function TextArea({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-label-md text-light-on-surface">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        rows={3}
        onChange={(event) => onChange(event.target.value)}
        className={FIELD_CLASS}
      />
    </div>
  );
}

export function RecordDrawer({
  open,
  title,
  saveLabel,
  pending,
  error,
  wide = false,
  hideActions = false,
  onClose,
  onSubmit,
  children,
}: {
  open: boolean;
  title: string;
  saveLabel: string;
  pending: boolean;
  error: string | null;
  wide?: boolean;
  hideActions?: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  if (!open) {
    return null;
  }
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!pending) {
      onSubmit();
    }
  };
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-light-on-surface/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-drawer-title"
        className={`flex h-full w-full flex-col border-l border-light-outline-variant bg-light-surface-container-lowest shadow-xl ${wide ? "max-w-5xl" : "max-w-md"}`}
      >
        <div className="flex items-center justify-between border-b border-light-outline-variant px-6 py-4">
          <h2 id="record-drawer-title" className="font-headline text-headline-sm text-light-on-surface">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded px-2 py-1 font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            Close
          </button>
        </div>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-4 overflow-auto p-6">
            {children}
            {error ? (
              <p role="alert" className="font-body text-body-md text-light-error">
                {error}
              </p>
            ) : null}
          </div>
          {hideActions ? null : (
            <div className="flex items-center justify-end gap-3 border-t border-light-outline-variant px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className="rounded bg-light-primary px-4 py-2 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
              >
                {pending ? "Saving…" : saveLabel}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center justify-center rounded bg-light-primary px-4 py-2 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container"
    >
      {children}
    </button>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <StatusBadge tone={active ? "success" : "neutral"}>{active ? "Active" : "Inactive"}</StatusBadge>
  );
}

export function RowActions({
  canWrite,
  active,
  onEdit,
  onToggle,
}: {
  canWrite: boolean;
  active: boolean;
  onEdit: () => void;
  onToggle: () => void;
}) {
  if (!canWrite) {
    return <span className="text-light-on-surface-variant">—</span>;
  }
  return (
    <div className="flex justify-end gap-2" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        onClick={onEdit}
        className="rounded border border-light-outline-variant px-2.5 py-1 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
      >
        Edit
      </button>
      <button
        type="button"
        onClick={onToggle}
        className="rounded border border-light-outline-variant px-2.5 py-1 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
      >
        {active ? "Deactivate" : "Activate"}
      </button>
    </div>
  );
}

export function useStatusChange<Row extends { id: string; isActive: boolean }>(
  apply: (row: Row) => Promise<unknown>,
  onDone: () => void,
) {
  const [row, setRow] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);

  return {
    row,
    error,
    pending,
    ask: (next: Row) => {
      setError(null);
      setRow(next);
    },
    cancel: () => {
      if (pendingRef.current) {
        return;
      }
      setRow(null);
      setError(null);
    },
    confirm: () => {
      if (!row || pendingRef.current) {
        return;
      }
      pendingRef.current = true;
      setPending(true);
      setError(null);
      void apply(row)
        .then(() => {
          setRow(null);
          onDone();
        })
        .catch((caught: unknown) => {
          setError(errorText(caught));
        })
        .finally(() => {
          pendingRef.current = false;
          setPending(false);
        });
    },
  };
}

export function StatusDialog({
  noun,
  label,
  active,
  pending,
  error,
  open,
  onConfirm,
  onCancel,
}: {
  noun: string;
  label: string;
  active: boolean;
  pending: boolean;
  error: string | null;
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const verb = active ? "Deactivate" : "Activate";
  return (
    <ConfirmDialog
      open={open}
      title={`${verb} ${noun}`}
      body={error ?? `${verb} ${label}?`}
      tone={error ? "error" : "warning"}
      confirmLabel={pending ? "Saving…" : verb}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
