"use client";

import { CircleCheck, Info, OctagonAlert, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

const TONES = {
  info: {
    tile: "bg-light-info-container text-light-on-info-container",
    action: "bg-light-info text-light-on-info",
    label: "text-light-info",
    word: "INFO",
    icon: Info,
  },
  success: {
    tile: "bg-light-secondary-container text-light-on-secondary-container",
    action: "bg-light-secondary text-light-on-secondary",
    label: "text-light-secondary",
    word: "SUCCESS",
    icon: CircleCheck,
  },
  warning: {
    tile: "bg-light-warning-container text-light-on-warning-container",
    action: "bg-light-warning text-light-on-warning",
    label: "text-light-warning",
    word: "WARNING",
    icon: TriangleAlert,
  },
  error: {
    tile: "bg-light-error-container text-light-on-error-container",
    action: "bg-light-error text-light-on-error",
    label: "text-light-error",
    word: "ERROR",
    icon: OctagonAlert,
  },
} as const;

export type DialogTone = keyof typeof TONES;

export function ConfirmDialog({
  open,
  title,
  body,
  tone = "warning",
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  tone?: DialogTone;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) {
    return null;
  }
  const style = TONES[tone];
  const Icon = style.icon;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="w-full max-w-md overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-xl"
      >
        <div className="flex items-start gap-4 p-6">
          <div
            className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${style.tile}`}
          >
            <Icon className="size-[22px]" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="confirm-dialog-title"
              className="font-title text-title-md text-light-on-surface"
            >
              {title}
            </h2>
            <div className="mt-1.5 font-body text-body-md text-light-on-surface-variant">
              {body}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-light-outline-variant bg-light-surface-container-low px-6 py-3.5">
          <span className={`font-mono text-mono-sm ${style.label}`}>{style.word}</span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-md text-light-on-surface hover:bg-light-surface-container"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded px-3.5 py-1.5 font-label text-label-md hover:opacity-90 ${style.action}`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
