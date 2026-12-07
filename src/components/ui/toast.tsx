"use client";

import { useSyncExternalStore } from "react";

export type ToastTone = "info" | "success" | "warning" | "error";

type ToastItem = {
  id: string;
  message: string;
  tone: ToastTone;
};

const TOAST_MS = 2600;
const TONE_CLASS: Record<ToastTone, string> = {
  info: "bg-light-info-container text-light-on-info-container",
  success: "bg-light-secondary-container text-light-on-secondary-container",
  warning: "bg-light-warning-container text-light-on-warning-container",
  error: "bg-light-error-container text-light-on-error-container",
};

const EMPTY: ToastItem[] = [];
let items: ToastItem[] = EMPTY;
const listeners = new Set<() => void>();

function emit(next: ToastItem[]) {
  items = next;
  listeners.forEach((listener) => listener());
}

export function showToast(message: string, tone: ToastTone = "success") {
  const id = crypto.randomUUID();
  emit([...items, { id, message, tone }]);
  window.setTimeout(() => {
    emit(items.filter((item) => item.id !== id));
  }, TOAST_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function ToastViewport() {
  const current = useSyncExternalStore(subscribe, () => items, () => EMPTY);
  if (current.length === 0) {
    return null;
  }
  return (
    <div className="fixed right-5 bottom-5 z-50 flex flex-col gap-2">
      {current.map((item) => (
        <div
          key={item.id}
          role="status"
          className={`rounded-lg px-4 py-2.5 font-body text-body-md shadow-lg ${TONE_CLASS[item.tone]}`}
        >
          {item.message}
        </div>
      ))}
    </div>
  );
}
